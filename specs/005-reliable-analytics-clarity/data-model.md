# Phase 1 Data Model: Reliable Analytics & Microsoft Clarity

**Feature**: `005-reliable-analytics-clarity` | **Date**: 2026-12-01  
**Spec**: [spec.md](file:///c:/Users/vnLocLeE/Code/ti-coolture/specs/005-reliable-analytics-clarity/spec.md)

## 1. PostgreSQL Schema Evolution (`supabase/migrations/00025_reliable_analytics_and_shop_saves.sql`)

All changes are strictly additive and backwards-compatible (`Constitution §III`).

### 1.1 Enum Extensions

```sql
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'wishlist_remove';
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'shop_save';
ALTER TYPE click_target ADD VALUE IF NOT EXISTS 'shop_unsave';

ALTER TYPE social_platform ADD VALUE IF NOT EXISTS 'email';
```

### 1.2 Table Additions

1. **`shops`**
   - `favorite_count integer NOT NULL DEFAULT 0`: Tracks net "Lưu shop" saves per shop.

2. **`click_events`**
   - `event_id text`: Optional idempotency token from client (`UUID v4`).
   - Partial unique index: `CREATE UNIQUE INDEX IF NOT EXISTS idx_click_events_event_id ON click_events (event_id) WHERE event_id IS NOT NULL;`

3. **`analytics_processed_events`** *(New Idempotency Ledger)*
   - `event_id text PRIMARY KEY`: Globally unique client-generated UUID per tracked event.
   - `created_at timestamptz NOT NULL DEFAULT now()`: Used for periodic 7-day pruning (`idx_processed_events_created_at`).

### 1.3 Atomic Server RPC Functions

1. **`try_claim_event_id(p_event_id text) RETURNS boolean`**
   - Executes `INSERT INTO analytics_processed_events (event_id) VALUES (p_event_id) ON CONFLICT (event_id) DO NOTHING RETURNING true`.
   - Returns `true` if the event is newly claimed (proceed with increments), or `false` if already processed (deduplicate, acknowledge cleanly).

2. **`upsert_daily_metrics_atomic(...) RETURNS void`**
   - Accepts delta parameters:
     - `p_metric_date date` (Vietnam UTC+7 calendar date)
     - `p_visitors_delta integer DEFAULT 0`
     - `p_page_views_delta integer DEFAULT 0`
     - `p_new_visitors_delta integer DEFAULT 0`
     - `p_returning_visitors_delta integer DEFAULT 0`
     - `p_mobile_delta integer DEFAULT 0`
     - `p_desktop_delta integer DEFAULT 0`
     - `p_tablet_delta integer DEFAULT 0`
     - `p_catalog_delta integer DEFAULT 0`
     - `p_detail_delta integer DEFAULT 0`
     - `p_wishlist_delta integer DEFAULT 0`
     - `p_outbound_delta integer DEFAULT 0`
     - `p_ref_source text DEFAULT NULL`
     - `p_platform text DEFAULT NULL`
   - Executes atomic `INSERT INTO analytics_daily_metrics (...) ON CONFLICT (metric_date) DO UPDATE SET ...` including atomic `jsonb_set` increment for `traffic_sources` (`p_ref_source`) and `outbound_by_platform` (`p_platform`).
   - Guarantees zero lost updates under concurrent bursts and ensures any event (heart, product view, outbound click) can initialize a new day's row cleanly.

3. **`increment_shop_favorite(p_shop_id uuid, p_delta integer) RETURNS integer`**
   - Executes `UPDATE shops SET favorite_count = GREATEST(0, COALESCE(favorite_count, 0) + p_delta) WHERE id = p_shop_id RETURNING favorite_count`.

4. **Defensive API Fallbacks**
   - If `00025` has not yet been applied in an environment, `api/pulse.ts` catches missing RPC/column/enum errors gracefully, preserves Upstash Redis idempotency when available, and falls back to safe column inserts/updates without returning HTTP 500.

---

## 2. TypeScript Contract Updates (`src/types.ts`)

```ts
export type TrackingEventType =
  | "session_start"
  | "page_view"
  | "product_view"
  | "shop_view"
  | "wishlist_toggle"
  | "shop_save_toggle"
  | "outbound_click"
  | "search_query";

export type OutboundPlatform =
  | "shopee"
  | "instagram"
  | "zalo"
  | "tiktok"
  | "facebook"
  | "threads"
  | "website"
  | "email";

export interface TrackingPayload {
  eventId: string; // UUID v4 for server deduplication
  sessionId: string; // Client session identifier (30-min / VN-midnight boundary)
  occurredAt: string; // ISO timestamp
  metricDateVn: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh (UTC+7)
  type: TrackingEventType;
  productId?: string;
  shopId?: string;
  targetUrl?: string;
  platform?: OutboundPlatform;
  isNewVisitor?: boolean;
  deviceType?: "mobile" | "desktop" | "tablet";
  referrerSource?: "organic" | "social" | "direct" | "referral" | "other";
  searchQuery?: string;
  favoriteDelta?: 1 | -1;
}
```

---

## 3. Client Storage Schemas (`src/lib/analytics.ts`)

All storage keys wrap `try/catch` over `localStorage` and `sessionStorage` and seamlessly fall back to module-scoped memory when browsers (e.g., iOS Safari Private Mode, strict embedded WebViews) deny storage writes.

| Key | Storage | Shape / Type | Purpose & Lifecycle |
| :--- | :--- | :--- | :--- |
| `ti_visitor_ever` | `localStorage` (fallback memory; reads legacy `ti_visited_before` too) | `"1"` | Distinguishes lifetime new vs. returning visitor without storing PII. Evaluated once per new session start. |
| `ti_session_state` | `sessionStorage` (fallback memory) | `{ id: string; isNewVisitor: boolean; lastActivityAt: number; dateVn: string; catalogCounted?: boolean }` | Expires after 30 minutes of inactivity or whenever `dateVn` crosses Vietnam midnight (`Asia/Ho_Chi_Minh`). Triggers `session_start` once per session. |
| `ti_pulse_queue_v1` | `localStorage` (fallback memory) | `QueuedTrackingEvent[]` (max `100` entries, `7d` TTL) | FIFO queue of unacknowledged `TrackingPayload` objects. Items are removed only when `/api/pulse?op=sync` returns `acceptedIds` / `deduplicatedIds`. |

---

## 4. State Transitions

### 4.1 Event Lifecycle (Client Queue -> Server Claim -> Storage Cleanup)
`User Gesture` -> `Sync enqueue(eventId)` -> `350ms Debounced Batch Flush (fetch keepalive)` OR `Beacon Flush (pagehide/outbound)`
-> **Server `POST /api/pulse?op=sync`**:
  - Is Bot UA? -> Skip counting, return `eventId` in `acceptedIds`.
  - Claim `eventId` via Redis pre-check + `try_claim_event_id`:
    - **Already Claimed**: Skip counters, return `eventId` in `deduplicatedIds`.
    - **Newly Claimed**: Apply atomic counter RPCs (`increment_product_favorite`, `increment_shop_favorite`, `increment_product_view`, `increment_shop_metric`) + `upsert_daily_metrics_atomic` + append `click_events`/`search_logs` -> return `eventId` in `acceptedIds`.
-> **Client**:
  - HTTP 200: Remove `acceptedIds ∪ deduplicatedIds` from `ti_pulse_queue_v1`.
  - Network Error / Non-200 / Offline: Keep events in `ti_pulse_queue_v1`; retry with backoff (`2s -> 5s -> 15s -> 30s`) and on `online`, `visibilitychange`, `pageshow`, and next boot.
