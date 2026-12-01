-- ============ RELIABLE ANALYTICS, IDEMPOTENCY & SHOP SAVES ============
-- Additive, backwards-compatible schema evolution for Feature 005.
-- Eliminates daily rollup race conditions, enables server-side idempotency,
-- tracks shop saves ("Lưu shop"), and prevents false wishlist_add logs on un-save.

-- 1. Additive Enum Values (idempotent)
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'wishlist_remove';
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'shop_save';
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'shop_unsave';

ALTER TYPE social_platform ADD VALUE IF NOT EXISTS 'email';

-- 2. Table Additions
ALTER TABLE shops ADD COLUMN IF NOT EXISTS favorite_count integer NOT NULL DEFAULT 0;

ALTER TABLE click_events ADD COLUMN IF NOT EXISTS event_id text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_click_events_event_id
  ON click_events (event_id)
  WHERE event_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS analytics_processed_events (
  event_id   text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_processed_events_created_at
  ON analytics_processed_events (created_at);

-- 3. Idempotent Event Claim RPC (at-least-once delivery, exactly-once counting)
CREATE OR REPLACE FUNCTION try_claim_event_id(p_event_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_event_id IS NULL OR length(trim(p_event_id)) = 0 THEN
    RETURN true;
  END IF;

  INSERT INTO analytics_processed_events (event_id)
  VALUES (trim(p_event_id))
  ON CONFLICT (event_id) DO NOTHING;

  IF FOUND THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION try_claim_event_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION try_claim_event_id(text) TO service_role, anon, authenticated;

-- 4. Atomic Shop Favorite Counter RPC ("Lưu shop", floored at 0)
CREATE OR REPLACE FUNCTION increment_shop_favorite(
  p_shop_id uuid,
  p_delta integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_new_count integer;
BEGIN
  UPDATE shops
  SET favorite_count = GREATEST(0, COALESCE(favorite_count, 0) + p_delta)
  WHERE id = p_shop_id
  RETURNING favorite_count INTO v_new_count;

  RETURN COALESCE(v_new_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION increment_shop_favorite(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_shop_favorite(uuid, integer) TO service_role, anon, authenticated;

-- 5. Atomic Daily Rollup Upsert RPC (eliminates Read-Modify-Write lost updates & cold-day drops)
CREATE OR REPLACE FUNCTION upsert_daily_metrics_atomic(
  p_metric_date date,
  p_visitors_delta integer DEFAULT 0,
  p_page_views_delta integer DEFAULT 0,
  p_new_visitors_delta integer DEFAULT 0,
  p_returning_visitors_delta integer DEFAULT 0,
  p_mobile_delta integer DEFAULT 0,
  p_desktop_delta integer DEFAULT 0,
  p_tablet_delta integer DEFAULT 0,
  p_catalog_delta integer DEFAULT 0,
  p_detail_delta integer DEFAULT 0,
  p_wishlist_delta integer DEFAULT 0,
  p_outbound_delta integer DEFAULT 0,
  p_ref_source text DEFAULT NULL,
  p_platform text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_init_sources jsonb;
  v_init_platforms jsonb;
BEGIN
  v_init_sources := CASE
    WHEN p_ref_source IS NOT NULL AND length(trim(p_ref_source)) > 0
      THEN jsonb_build_object(trim(p_ref_source), 1)
    ELSE '{}'::jsonb
  END;

  v_init_platforms := CASE
    WHEN p_platform IS NOT NULL AND length(trim(p_platform)) > 0
      THEN jsonb_build_object(trim(p_platform), 1)
    ELSE '{}'::jsonb
  END;

  INSERT INTO analytics_daily_metrics (
    metric_date,
    total_visitors,
    total_page_views,
    new_visitors,
    returning_visitors,
    mobile_sessions,
    desktop_sessions,
    tablet_sessions,
    catalog_browsers,
    detail_viewers,
    wishlist_engagements,
    outbound_conversions,
    traffic_sources,
    outbound_by_platform,
    updated_at
  )
  VALUES (
    p_metric_date,
    GREATEST(0, COALESCE(p_visitors_delta, 0)),
    GREATEST(0, COALESCE(p_page_views_delta, 0)),
    GREATEST(0, COALESCE(p_new_visitors_delta, 0)),
    GREATEST(0, COALESCE(p_returning_visitors_delta, 0)),
    GREATEST(0, COALESCE(p_mobile_delta, 0)),
    GREATEST(0, COALESCE(p_desktop_delta, 0)),
    GREATEST(0, COALESCE(p_tablet_delta, 0)),
    GREATEST(0, COALESCE(p_catalog_delta, 0)),
    GREATEST(0, COALESCE(p_detail_delta, 0)),
    GREATEST(0, COALESCE(p_wishlist_delta, 0)),
    GREATEST(0, COALESCE(p_outbound_delta, 0)),
    v_init_sources,
    v_init_platforms,
    now()
  )
  ON CONFLICT (metric_date) DO UPDATE SET
    total_visitors = COALESCE(analytics_daily_metrics.total_visitors, 0) + COALESCE(p_visitors_delta, 0),
    total_page_views = COALESCE(analytics_daily_metrics.total_page_views, 0) + COALESCE(p_page_views_delta, 0),
    new_visitors = COALESCE(analytics_daily_metrics.new_visitors, 0) + COALESCE(p_new_visitors_delta, 0),
    returning_visitors = COALESCE(analytics_daily_metrics.returning_visitors, 0) + COALESCE(p_returning_visitors_delta, 0),
    mobile_sessions = COALESCE(analytics_daily_metrics.mobile_sessions, 0) + COALESCE(p_mobile_delta, 0),
    desktop_sessions = COALESCE(analytics_daily_metrics.desktop_sessions, 0) + COALESCE(p_desktop_delta, 0),
    tablet_sessions = COALESCE(analytics_daily_metrics.tablet_sessions, 0) + COALESCE(p_tablet_delta, 0),
    catalog_browsers = COALESCE(analytics_daily_metrics.catalog_browsers, 0) + COALESCE(p_catalog_delta, 0),
    detail_viewers = COALESCE(analytics_daily_metrics.detail_viewers, 0) + COALESCE(p_detail_delta, 0),
    wishlist_engagements = COALESCE(analytics_daily_metrics.wishlist_engagements, 0) + COALESCE(p_wishlist_delta, 0),
    outbound_conversions = COALESCE(analytics_daily_metrics.outbound_conversions, 0) + COALESCE(p_outbound_delta, 0),
    traffic_sources = CASE
      WHEN p_ref_source IS NOT NULL AND length(trim(p_ref_source)) > 0 THEN
        jsonb_set(
          COALESCE(analytics_daily_metrics.traffic_sources, '{}'::jsonb),
          ARRAY[trim(p_ref_source)],
          to_jsonb(COALESCE((analytics_daily_metrics.traffic_sources ->> trim(p_ref_source))::integer, 0) + 1),
          true
        )
      ELSE COALESCE(analytics_daily_metrics.traffic_sources, '{}'::jsonb)
    END,
    outbound_by_platform = CASE
      WHEN p_platform IS NOT NULL AND length(trim(p_platform)) > 0 THEN
        jsonb_set(
          COALESCE(analytics_daily_metrics.outbound_by_platform, '{}'::jsonb),
          ARRAY[trim(p_platform)],
          to_jsonb(COALESCE((analytics_daily_metrics.outbound_by_platform ->> trim(p_platform))::integer, 0) + 1),
          true
        )
      ELSE COALESCE(analytics_daily_metrics.outbound_by_platform, '{}'::jsonb)
    END,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION upsert_daily_metrics_atomic(
  date, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION upsert_daily_metrics_atomic(
  date, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, text
) TO service_role, anon, authenticated;
