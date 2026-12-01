import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "./_lib/supabaseAdmin.js";
import { authenticateStaffMember } from "./_lib/supabaseAuth.js";
import { getCache, getRedis, setCache } from "./_lib/redis.js";

interface IngestEvent {
  eventId?: string;
  sessionId?: string;
  occurredAt?: string;
  metricDateVn?: string;
  type:
    | "session_start"
    | "page_view"
    | "product_view"
    | "shop_view"
    | "wishlist_toggle"
    | "shop_save_toggle"
    | "outbound_click"
    | "search_query";
  productId?: string;
  shopId?: string;
  targetUrl?: string;
  platform?: string;
  isNewVisitor?: boolean;
  deviceType?: "mobile" | "desktop" | "tablet";
  referrerSource?: "organic" | "social" | "direct" | "referral" | "other";
  searchQuery?: string;
  favoriteDelta?: number;
}

interface DailyDeltaParams {
  metricDate: string;
  visitors?: number;
  pageViews?: number;
  newVisitors?: number;
  returningVisitors?: number;
  mobile?: number;
  desktop?: number;
  tablet?: number;
  catalog?: number;
  detail?: number;
  wishlist?: number;
  outbound?: number;
  refSource?: string | null;
  platform?: string | null;
}

const BOT_UA_REGEX =
  /bot|crawler|spider|facebookexternalhit|facebot|zalo|telegrambot|whatsapp|slackbot|twitterbot|applebot|bingpreview|slurp|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|headlesschrome|playwright|puppeteer|lighthouse|vercel-screenshot|gtmetrix|pingdom|uptimerobot/i;

const vnDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getVietnamDateString(date: Date = new Date()): string {
  return vnDateFormatter.format(date);
}

function getVietnamDateMinusDays(daysAgo: number): string {
  return getVietnamDateString(new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000));
}

function resolveMetricDateVn(candidate?: string): string {
  const todayVn = getVietnamDateString();
  if (!candidate || !/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    return todayVn;
  }
  const candMs = Date.parse(`${candidate}T12:00:00+07:00`);
  const todayMs = Date.parse(`${todayVn}T12:00:00+07:00`);
  if (Number.isNaN(candMs) || Number.isNaN(todayMs)) {
    return todayVn;
  }
  const diffDays = (todayMs - candMs) / (24 * 60 * 60 * 1000);
  // Allow offline queued events up to 7 days old and +1 day clock skew
  if (diffDays >= -1 && diffDays <= 7) {
    return candidate;
  }
  return todayVn;
}

function isBotUserAgent(ua: string | string[] | undefined): boolean {
  const raw = Array.isArray(ua) ? ua.join(" ") : ua || "";
  return BOT_UA_REGEX.test(raw);
}

function parseIngestEvents(rawBody: unknown): IngestEvent[] {
  let parsed: unknown = rawBody;
  if (typeof rawBody === "string") {
    const trimmed = rawBody.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  } else if (Buffer.isBuffer(rawBody)) {
    try {
      parsed = JSON.parse(rawBody.toString("utf-8"));
    } catch {
      return [];
    }
  }

  if (!parsed || typeof parsed !== "object") return [];
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.slice(0, 50) as IngestEvent[];
}

async function claimEventId(supabase: SupabaseClient, eventId?: string): Promise<boolean> {
  if (!eventId || typeof eventId !== "string" || !eventId.trim()) {
    return true;
  }
  const cleanId = eventId.trim();

  // Fast Redis NX pre-check (24h window)
  try {
    const redis = getRedis();
    if (redis) {
      const setRes = await redis.set(`pulse:evt:${cleanId}`, "1", { nx: true, ex: 86400 });
      if (setRes === null) {
        return false;
      }
    }
  } catch {
    // Proceed cleanly to Postgres idempotency check
  }

  // Authoritative Postgres deduplication ledger (Migration 00025)
  try {
    const { data, error } = await supabase.rpc("try_claim_event_id", { p_event_id: cleanId });
    if (!error && data === false) {
      return false;
    }
  } catch {
    // Graceful fallback if migration 00025 is not yet applied
  }

  return true;
}

async function applyDailyDelta(supabase: SupabaseClient, params: DailyDeltaParams): Promise<void> {
  try {
    const { error } = await supabase.rpc("upsert_daily_metrics_atomic", {
      p_metric_date: params.metricDate,
      p_visitors_delta: params.visitors || 0,
      p_page_views_delta: params.pageViews || 0,
      p_new_visitors_delta: params.newVisitors || 0,
      p_returning_visitors_delta: params.returningVisitors || 0,
      p_mobile_delta: params.mobile || 0,
      p_desktop_delta: params.desktop || 0,
      p_tablet_delta: params.tablet || 0,
      p_catalog_delta: params.catalog || 0,
      p_detail_delta: params.detail || 0,
      p_wishlist_delta: params.wishlist || 0,
      p_outbound_delta: params.outbound || 0,
      p_ref_source: params.refSource || null,
      p_platform: params.platform || null,
    });
    if (!error) return;
  } catch {
    // Fall back to defensive upsert below if RPC is missing
  }

  // Pre-migration defensive fallback (handles cold-day INSERT for all event types)
  try {
    const { data: existing } = await supabase
      .from("analytics_daily_metrics")
      .select("*")
      .eq("metric_date", params.metricDate)
      .maybeSingle();

    if (existing) {
      const sources = { ...(existing.traffic_sources || {}) } as Record<string, number>;
      if (params.refSource) {
        sources[params.refSource] = (sources[params.refSource] || 0) + 1;
      }
      const platforms = { ...(existing.outbound_by_platform || {}) } as Record<string, number>;
      if (params.platform) {
        platforms[params.platform] = (platforms[params.platform] || 0) + 1;
      }

      await supabase
        .from("analytics_daily_metrics")
        .update({
          total_visitors: (existing.total_visitors || 0) + (params.visitors || 0),
          total_page_views: (existing.total_page_views || 0) + (params.pageViews || 0),
          new_visitors: (existing.new_visitors || 0) + (params.newVisitors || 0),
          returning_visitors: (existing.returning_visitors || 0) + (params.returningVisitors || 0),
          mobile_sessions: (existing.mobile_sessions || 0) + (params.mobile || 0),
          desktop_sessions: (existing.desktop_sessions || 0) + (params.desktop || 0),
          tablet_sessions: (existing.tablet_sessions || 0) + (params.tablet || 0),
          catalog_browsers: (existing.catalog_browsers || 0) + (params.catalog || 0),
          detail_viewers: (existing.detail_viewers || 0) + (params.detail || 0),
          wishlist_engagements: (existing.wishlist_engagements || 0) + (params.wishlist || 0),
          outbound_conversions: (existing.outbound_conversions || 0) + (params.outbound || 0),
          traffic_sources: sources,
          outbound_by_platform: platforms,
          updated_at: new Date().toISOString(),
        })
        .eq("metric_date", params.metricDate);
    } else {
      await supabase.from("analytics_daily_metrics").insert({
        metric_date: params.metricDate,
        total_visitors: Math.max(0, params.visitors || 0),
        total_page_views: Math.max(0, params.pageViews || 0),
        new_visitors: Math.max(0, params.newVisitors || 0),
        returning_visitors: Math.max(0, params.returningVisitors || 0),
        mobile_sessions: Math.max(0, params.mobile || 0),
        desktop_sessions: Math.max(0, params.desktop || 0),
        tablet_sessions: Math.max(0, params.tablet || 0),
        catalog_browsers: Math.max(0, params.catalog || 0),
        detail_viewers: Math.max(0, params.detail || 0),
        wishlist_engagements: Math.max(0, params.wishlist || 0),
        outbound_conversions: Math.max(0, params.outbound || 0),
        traffic_sources: params.refSource ? { [params.refSource]: 1 } : {},
        outbound_by_platform: params.platform ? { [params.platform]: 1 } : {},
      });
    }
  } catch (err) {
    console.warn("[Pulse] Daily metrics fallback error:", err);
  }
}

async function safeInsertClickEvent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  eventId?: string
): Promise<boolean> {
  const payload: Record<string, unknown> = eventId ? { ...row, event_id: eventId } : row;
  try {
    const { error } = await supabase.from("click_events").insert(payload);
    if (!error) return true;
    if (eventId) {
      // Fallback if click_events.event_id column is not yet migrated
      const { error: fbErr } = await supabase.from("click_events").insert(row);
      return !fbErr;
    }
    return false;
  } catch {
    if (eventId) {
      try {
        const { error: fbErr } = await supabase.from("click_events").insert(row);
        return !fbErr;
      } catch {
        return false;
      }
    }
    return false;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return res.status(200).end();
  }

  res.setHeader("Access-Control-Allow-Origin", "*");

  // =========================================================================
  // 1. INGESTION HANDLER (POST /api/pulse?op=sync)
  // =========================================================================
  if (req.method === "POST") {
    try {
      if (isBotUserAgent(req.headers["user-agent"])) {
        return res.status(200).json({
          ok: true,
          skippedBot: true,
          acceptedIds: [],
          deduplicatedIds: [],
        });
      }

      const supabase = getSupabaseAdmin();
      const events = parseIngestEvents(req.body);
      const acceptedIds: string[] = [];
      const deduplicatedIds: string[] = [];
      const failedIds: string[] = [];

      for (const ev of events) {
        if (!ev || !ev.type) continue;

        const evId = typeof ev.eventId === "string" && ev.eventId.trim() ? ev.eventId.trim() : undefined;

        try {
          const claimed = await claimEventId(supabase, evId);
          if (!claimed) {
            if (evId) deduplicatedIds.push(evId);
            continue;
          }

          const metricDate = resolveMetricDateVn(ev.metricDateVn);
          const device = ev.deviceType === "desktop" || ev.deviceType === "tablet" ? ev.deviceType : "mobile";
          const isNew = Boolean(ev.isNewVisitor);
          const refSource = ev.referrerSource || "direct";

          // A. Explicit Session Start (increments visitors once per session)
          if (ev.type === "session_start") {
            await applyDailyDelta(supabase, {
              metricDate,
              visitors: 1,
              newVisitors: isNew ? 1 : 0,
              returningVisitors: isNew ? 0 : 1,
              mobile: device === "mobile" ? 1 : 0,
              desktop: device === "desktop" ? 1 : 0,
              tablet: device === "tablet" ? 1 : 0,
              refSource,
            });
          }

          // B. Page View
          else if (ev.type === "page_view") {
            const isCatalog =
              Boolean(ev.targetUrl) &&
              (ev.targetUrl!.startsWith("/products") || ev.targetUrl!.startsWith("/stores"));

            // New client always sends session_start separately; legacy cached clients omit sessionId
            if (!ev.sessionId) {
              await applyDailyDelta(supabase, {
                metricDate,
                visitors: 1,
                pageViews: 1,
                newVisitors: isNew ? 1 : 0,
                returningVisitors: isNew ? 0 : 1,
                mobile: device === "mobile" ? 1 : 0,
                desktop: device === "desktop" ? 1 : 0,
                tablet: device === "tablet" ? 1 : 0,
                catalog: isCatalog ? 1 : 0,
                refSource,
              });
            } else {
              await applyDailyDelta(supabase, {
                metricDate,
                pageViews: 1,
                catalog: isCatalog ? 1 : 0,
              });
            }
          }

          // C. Product View
          else if (ev.type === "product_view" && ev.productId) {
            try {
              await supabase.rpc("increment_product_view", { p_product_id: ev.productId });
            } catch {
              await supabase
                .from("products")
                .update({ updated_at: new Date().toISOString() })
                .eq("id", ev.productId);
            }

            await safeInsertClickEvent(
              supabase,
              {
                target_type: "product_view",
                product_id: ev.productId,
                shop_id: ev.shopId || null,
                device_type: device,
                visitor_hash: "anon",
                session_id: ev.sessionId || "anon",
              },
              evId
            );

            await applyDailyDelta(supabase, { metricDate, detail: 1 });
          }

          // D. Shop View
          else if (ev.type === "shop_view" && ev.shopId) {
            try {
              await supabase.rpc("increment_shop_metric", {
                p_shop_id: ev.shopId,
                p_is_outbound: false,
              });
            } catch {
              await supabase
                .from("shops")
                .update({ updated_at: new Date().toISOString() })
                .eq("id", ev.shopId);
            }

            await safeInsertClickEvent(
              supabase,
              {
                target_type: "shop_view",
                shop_id: ev.shopId,
                device_type: device,
                visitor_hash: "anon",
                session_id: ev.sessionId || "anon",
              },
              evId
            );

            await applyDailyDelta(supabase, { metricDate, detail: 1 });
          }

          // E. Product Wishlist Toggle (+1 / -1)
          else if (ev.type === "wishlist_toggle" && ev.productId) {
            const delta = ev.favoriteDelta === -1 ? -1 : 1;
            try {
              await supabase.rpc("increment_product_favorite", {
                p_product_id: ev.productId,
                p_delta: delta,
              });
            } catch {
              // Ignore silently if RPC fails
            }

            if (delta > 0) {
              await safeInsertClickEvent(
                supabase,
                {
                  target_type: "wishlist_add",
                  product_id: ev.productId,
                  device_type: device,
                  visitor_hash: "anon",
                  session_id: ev.sessionId || "anon",
                },
                evId
              );
              await applyDailyDelta(supabase, { metricDate, wishlist: 1 });
            } else {
              // Never log un-save as wishlist_add; log wishlist_remove if enum migrated
              await safeInsertClickEvent(
                supabase,
                {
                  target_type: "wishlist_remove",
                  product_id: ev.productId,
                  device_type: device,
                  visitor_hash: "anon",
                  session_id: ev.sessionId || "anon",
                },
                evId
              );
            }
          }

          // F. Shop Save / Follow Toggle (+1 / -1)
          else if (ev.type === "shop_save_toggle" && ev.shopId) {
            const delta = ev.favoriteDelta === -1 ? -1 : 1;
            try {
              await supabase.rpc("increment_shop_favorite", {
                p_shop_id: ev.shopId,
                p_delta: delta,
              });
            } catch {
              // Pre-migration defensive fallback
            }

            await safeInsertClickEvent(
              supabase,
              {
                target_type: delta > 0 ? "shop_save" : "shop_unsave",
                shop_id: ev.shopId,
                device_type: device,
                visitor_hash: "anon",
                session_id: ev.sessionId || "anon",
              },
              evId
            );

            if (delta > 0) {
              await applyDailyDelta(supabase, { metricDate, wishlist: 1 });
            }
          }

          // G. Outbound Click (Referral Conversion to Shop)
          else if (ev.type === "outbound_click" && ev.shopId) {
            const platform = ev.platform || "website";
            try {
              await supabase.rpc("increment_shop_metric", {
                p_shop_id: ev.shopId,
                p_is_outbound: true,
              });
            } catch {
              // Ignore if shop missing
            }

            const clickRow: Record<string, unknown> = {
              target_type: "social_link",
              shop_id: ev.shopId,
              product_id: ev.productId || null,
              platform,
              device_type: device,
              visitor_hash: "anon",
              session_id: ev.sessionId || "anon",
            };

            const inserted = await safeInsertClickEvent(supabase, clickRow, evId);
            if (!inserted && platform === "email") {
              await safeInsertClickEvent(supabase, { ...clickRow, platform: "website" }, evId);
            }

            await applyDailyDelta(supabase, {
              metricDate,
              outbound: 1,
              platform,
            });
          }

          // H. Search Query Log
          else if (ev.type === "search_query" && ev.searchQuery) {
            try {
              await supabase.from("search_logs").insert({
                query: ev.searchQuery.trim(),
                normalized: ev.searchQuery.trim().toLowerCase(),
                result_count: 1,
              });
            } catch {
              // Ignore search log errors
            }
          }

          if (evId) acceptedIds.push(evId);
        } catch (itemErr) {
          console.warn("[Pulse] Event processing failure:", itemErr);
          if (evId) failedIds.push(evId);
        }
      }

      return res.status(200).json({
        ok: true,
        acceptedIds,
        deduplicatedIds,
        ...(failedIds.length > 0 ? { failedIds } : {}),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.error("[Pulse Ingestion Error]:", err);
      return res.status(200).json({ ok: false, error: msg, acceptedIds: [], deduplicatedIds: [] });
    }
  }

  // =========================================================================
  // 2. REPORTING HANDLER (GET /api/pulse?op=report)
  // =========================================================================
  if (req.method === "GET") {
    try {
      await authenticateStaffMember(req.headers.authorization);

      const period = (req.query.period as string) || "30d";
      const customStart = req.query.start_date as string;
      const customEnd = req.query.end_date as string;
      const forcePurge = req.query.purge === "true";

      const todayVn = getVietnamDateString();
      let startIso: string;
      let endIso: string = todayVn;

      if (period === "today") {
        startIso = todayVn;
        endIso = todayVn;
      } else if (period === "7d") {
        startIso = getVietnamDateMinusDays(6);
      } else if (period === "month") {
        startIso = `${todayVn.slice(0, 8)}01`;
      } else if (period === "custom" && customStart && customEnd) {
        startIso = customStart;
        endIso = customEnd;
      } else {
        // Default: 30 days
        startIso = getVietnamDateMinusDays(29);
      }

      const startMs = new Date(`${startIso}T00:00:00+07:00`).getTime();
      const endMs = new Date(`${endIso}T23:59:59.999+07:00`).getTime();

      const cacheKey = `analytics:overview:v2:${period}:${startIso}:${endIso}`;
      if (!forcePurge) {
        const cached = await getCache<Record<string, unknown>>(cacheKey);
        if (cached) {
          res.setHeader("Cache-Control", "private, max-age=30");
          res.setHeader("X-Cache", "HIT");
          return res.status(200).json(cached);
        }
      }

      const supabase = getSupabaseAdmin();

      const [
        dailyMetricsRes,
        shopsRes,
        productsRes,
        categoriesRes,
        topViewedProductsRes,
        topFavoritedProductsRes,
        topShopsRes,
        searchLogsRes,
      ] = await Promise.all([
        supabase
          .from("analytics_daily_metrics")
          .select("*")
          .gte("metric_date", startIso)
          .lte("metric_date", endIso)
          .order("metric_date", { ascending: true }),

        supabase.from("shops").select("id, name, status, view_count, outbound_click_count, created_at"),

        supabase.from("products").select("id, name_vi, status, category_id, view_count, favorite_count, created_at"),

        supabase.from("categories").select("id, name_vi, slug"),

        supabase
          .from("products")
          .select("id, name_vi, view_count, shops!inner(name, status)")
          .eq("status", "published")
          .eq("shops.status", "published")
          .eq("product_hidden", false)
          .eq("shop_hidden", false)
          .gt("view_count", 0)
          .order("view_count", { ascending: false })
          .limit(10),

        supabase
          .from("products")
          .select("id, name_vi, favorite_count, shops!inner(name, status)")
          .eq("status", "published")
          .eq("shops.status", "published")
          .eq("product_hidden", false)
          .eq("shop_hidden", false)
          .gt("favorite_count", 0)
          .order("favorite_count", { ascending: false })
          .limit(10),

        supabase
          .from("shops")
          .select("id, name, view_count")
          .eq("status", "published")
          .gt("view_count", 0)
          .order("view_count", { ascending: false })
          .limit(10),

        supabase
          .from("search_logs")
          .select("query, normalized")
          .gte("created_at", new Date(`${startIso}T00:00:00+07:00`).toISOString())
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      // Defensive fallback for Top Products if visibility columns differ
      let viewedProdRows: Array<Record<string, unknown>> = (topViewedProductsRes.data || []) as Array<
        Record<string, unknown>
      >;
      if (topViewedProductsRes.error) {
        const fb = await supabase
          .from("products")
          .select("id, name_vi, view_count, shops(name)")
          .eq("status", "published")
          .gt("view_count", 0)
          .order("view_count", { ascending: false })
          .limit(10);
        viewedProdRows = (fb.data || []) as Array<Record<string, unknown>>;
      }

      let favProdRows: Array<Record<string, unknown>> = (topFavoritedProductsRes.data || []) as Array<
        Record<string, unknown>
      >;
      if (topFavoritedProductsRes.error) {
        const fb = await supabase
          .from("products")
          .select("id, name_vi, favorite_count, shops(name)")
          .eq("status", "published")
          .gt("favorite_count", 0)
          .order("favorite_count", { ascending: false })
          .limit(10);
        favProdRows = (fb.data || []) as Array<Record<string, unknown>>;
      }

      const dailyMetrics = dailyMetricsRes.data || [];
      const shops = shopsRes.data || [];
      const products = productsRes.data || [];
      const categories = categoriesRes.data || [];

      let totalVisitors = 0;
      let totalPageViews = 0;
      let newVisitors = 0;
      let returningVisitors = 0;
      let mobileSessions = 0;
      let desktopSessions = 0;
      let tabletSessions = 0;
      let catalogBrowsers = 0;
      let detailViewers = 0;
      let wishlistEngagements = 0;
      let outboundConversions = 0;
      const trafficSourceMap: Record<string, number> = {};
      const outboundPlatformMap: Record<string, number> = {
        shopee: 0,
        instagram: 0,
        zalo: 0,
        tiktok: 0,
        facebook: 0,
        threads: 0,
        website: 0,
        email: 0,
      };

      const visitorsOverTime = dailyMetrics.map((dm) => {
        totalVisitors += dm.total_visitors || 0;
        totalPageViews += dm.total_page_views || 0;
        newVisitors += dm.new_visitors || 0;
        returningVisitors += dm.returning_visitors || 0;
        mobileSessions += dm.mobile_sessions || 0;
        desktopSessions += dm.desktop_sessions || 0;
        tabletSessions += dm.tablet_sessions || 0;
        catalogBrowsers += dm.catalog_browsers || 0;
        detailViewers += dm.detail_viewers || 0;
        wishlistEngagements += dm.wishlist_engagements || 0;
        outboundConversions += dm.outbound_conversions || 0;

        if (dm.traffic_sources && typeof dm.traffic_sources === "object") {
          for (const [k, v] of Object.entries(dm.traffic_sources as Record<string, unknown>)) {
            trafficSourceMap[k] = (trafficSourceMap[k] || 0) + Number(v || 0);
          }
        }

        if (dm.outbound_by_platform && typeof dm.outbound_by_platform === "object") {
          for (const [k, v] of Object.entries(dm.outbound_by_platform as Record<string, unknown>)) {
            outboundPlatformMap[k] = (outboundPlatformMap[k] || 0) + Number(v || 0);
          }
        }

        return {
          date: dm.metric_date,
          newVisitors: dm.new_visitors || 0,
          returningVisitors: dm.returning_visitors || 0,
        };
      });

      const activeShops = shops.filter((s) => s.status === "Approved" || s.status === "published").length;
      const pendingShops = shops.filter((s) => s.status === "Pending" || s.status === "pending_review").length;
      const publishedProducts = products.filter((p) => p.status === "published" || p.status === "Approved");
      const totalListedProducts = publishedProducts.length;
      const newProductsAdded = publishedProducts.filter((p) => {
        if (!p.created_at) return false;
        const created = new Date(p.created_at).getTime();
        return created >= startMs && created <= endMs;
      }).length;

      const totalDevices = mobileSessions + desktopSessions + tabletSessions;
      const devices = {
        mobilePercent: totalDevices > 0 ? Math.round((mobileSessions / totalDevices) * 100) : 0,
        desktopPercent: totalDevices > 0 ? Math.round((desktopSessions / totalDevices) * 100) : 0,
        tabletPercent: totalDevices > 0 ? Math.round((tabletSessions / totalDevices) * 100) : 0,
      };

      const totalNewVsRet = newVisitors + returningVisitors;
      const newVsReturning = {
        newCount: newVisitors,
        newPercent: totalNewVsRet > 0 ? Math.round((newVisitors / totalNewVsRet) * 100) : 0,
        returningCount: returningVisitors,
        returningPercent: totalNewVsRet > 0 ? Math.round((returningVisitors / totalNewVsRet) * 100) : 0,
      };

      const totalSources = Object.values(trafficSourceMap).reduce((a, b) => a + b, 0);
      const trafficSources =
        totalSources > 0
          ? Object.entries(trafficSourceMap).map(([source, val]) => ({
              source,
              sharePercent: Math.round((val / totalSources) * 100),
            }))
          : [
              { source: "Direct", sharePercent: 0 },
              { source: "Organic Search", sharePercent: 0 },
              { source: "Social Media", sharePercent: 0 },
              { source: "Referral", sharePercent: 0 },
            ];

      const categoryNameMap = new Map<string, string>();
      categories.forEach((c) => categoryNameMap.set(c.id, c.name_vi));

      const categoryCountMap: Record<string, number> = {};
      publishedProducts.forEach((p) => {
        const catName = (p.category_id && categoryNameMap.get(p.category_id)) || "Khác";
        categoryCountMap[catName] = (categoryCountMap[catName] || 0) + 1;
      });

      const totalProdsCount = publishedProducts.length || 1;
      const topCategories = Object.entries(categoryCountMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([category, count]) => ({
          category,
          percentage: Math.round((count / totalProdsCount) * 100),
        }));

      const topProductsViewed = (viewedProdRows || []).map((p: Record<string, unknown>, idx: number) => {
        const shopsField = p.shops as { name?: string } | Array<{ name?: string }> | null | undefined;
        const shopName = Array.isArray(shopsField) ? shopsField[0]?.name : shopsField?.name;
        return {
          id: String(p.id),
          rank: idx + 1,
          name: String(p.name_vi || ""),
          shopName: shopName || "Shop",
          count: Number(p.view_count || 0),
        };
      });

      const topProductsFavorited = (favProdRows || []).map((p: Record<string, unknown>, idx: number) => {
        const shopsField = p.shops as { name?: string } | Array<{ name?: string }> | null | undefined;
        const shopName = Array.isArray(shopsField) ? shopsField[0]?.name : shopsField?.name;
        return {
          id: String(p.id),
          rank: idx + 1,
          name: String(p.name_vi || ""),
          shopName: shopName || "Shop",
          count: Number(p.favorite_count || 0),
        };
      });

      const topShops = (topShopsRes.data || []).map((s: Record<string, unknown>, idx: number) => ({
        id: String(s.id),
        rank: idx + 1,
        name: String(s.name || ""),
        count: Number(s.view_count || 0),
      }));

      const queryMap: Record<string, number> = {};
      (searchLogsRes.data || []).forEach((sl) => {
        const q = sl.normalized || sl.query;
        if (q) queryMap[q] = (queryMap[q] || 0) + 1;
      });
      const topSearchKeywords = Object.entries(queryMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([keyword, count]) => ({ keyword, count }));

      // 5-Stage Conversion Funnel: never cap outboundConversions by optional wishlist count
      const stage1 = totalVisitors;
      const stage2 = catalogBrowsers;
      const stage3 = detailViewers;
      const stage4 = wishlistEngagements;
      const stage5 = outboundConversions;

      const calcDropOff = (prev: number, curr: number) => {
        const drop = Math.max(0, prev - curr);
        const rate = prev > 0 ? Math.min(100, Math.round((drop / prev) * 100)) : 0;
        const conv = prev > 0 ? Math.min(100, Math.round((curr / prev) * 100)) : curr > 0 ? 100 : 0;
        return { dropOffCount: drop, dropOffRate: rate, conversionRateFromPrevious: conv };
      };

      const conversionFunnel = {
        stages: [
          {
            stageKey: "visitors",
            label: "1. Lượt truy cập website",
            count: stage1,
            dropOffCount: 0,
            dropOffRate: 0,
            conversionRateFromPrevious: stage1 > 0 ? 100 : 0,
          },
          {
            stageKey: "catalog",
            label: "2. Khám phá danh mục / shop",
            count: stage2,
            ...calcDropOff(stage1, stage2),
          },
          {
            stageKey: "detail",
            label: "3. Xem chi tiết sản phẩm / shop",
            count: stage3,
            ...calcDropOff(stage2, stage3),
          },
          {
            stageKey: "wishlist",
            label: "4. Lưu yêu thích (Wishlist)",
            count: stage4,
            ...calcDropOff(stage3, stage4),
          },
          {
            stageKey: "outbound",
            label: "5. Chuyển đổi liên hệ / mua tại shop",
            count: stage5,
            ...calcDropOff(stage3 > 0 ? stage3 : stage1, stage5),
          },
        ],
        overallConversionRate: stage1 > 0 ? Number(((stage5 / stage1) * 100).toFixed(1)) : 0.0,
        outboundByPlatform: outboundPlatformMap,
      };

      const payload = {
        kpis: {
          totalVisitors,
          totalVisitorsChange: 0,
          totalPageViews,
          totalPageViewsChange: 0,
          activeShops,
          activeShopsChange: 0,
          pendingShops,
          totalListedProducts,
          totalListedProductsChange: 0,
          newProductsAdded,
        },
        visitorsOverTime,
        newVsReturning,
        devices,
        trafficSources,
        topCategories,
        topProductsViewed,
        topProductsFavorited,
        topShops,
        topSearchKeywords,
        conversionFunnel,
      };

      await setCache(cacheKey, payload, 180);

      res.setHeader("Cache-Control", forcePurge ? "no-store" : "private, max-age=30");
      res.setHeader("X-Cache", forcePurge ? "BYPASS" : "MISS");
      return res.status(200).json(payload);
    } catch (err: unknown) {
      console.error("[Pulse GET Error]:", err);
      const msg = err instanceof Error ? err.message : "Lỗi xử lý yêu cầu thống kê.";
      const isAuthErr = msg.includes("quản trị viên") || msg.includes("hết hạn");
      return res.status(isAuthErr ? 401 : 500).json({
        success: false,
        error: msg,
      });
    }
  }

  res.setHeader("Allow", ["GET", "POST", "OPTIONS"]);
  return res.status(405).json({ success: false, error: "Method Not Allowed" });
}
