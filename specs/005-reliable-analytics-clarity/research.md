# Phase 0 Research & Architectural Decisions: Reliable Analytics & Microsoft Clarity

**Feature**: `005-reliable-analytics-clarity` | **Date**: 2026-12-01  
**Spec**: [spec.md](file:///c:/Users/vnLocLeE/Code/ti-coolture/specs/005-reliable-analytics-clarity/spec.md)

## R1 — AdBlock-Proof First-Party Endpoint Within 12-Function Cap

- **Decision**: Rename `api/analytics.ts` to `api/pulse.ts` using neutral query operations (`POST /api/pulse?op=sync` for event ingestion and `GET /api/pulse?op=report` for Admin reporting), and add a backwards-compatible Vercel rewrite `{ "source": "/api/analytics", "destination": "/api/pulse" }` in `vercel.json` placed **before** `{ "source": "/api/(.*)", "destination": "/api/$1" }`.
- **Rationale**:
  - EasyPrivacy, AdGuard, 1Blocker, Brave Shields, and Safari Content Blockers aggressively block URLs containing substrings like `analytics`, `track`, `telemetry`, `pixel`, `stats`, `metrics`, or `collect`. Using `/api/pulse?op=sync` eliminates filter-list false positives on mobile phones while keeping traffic strictly first-party.
  - Because `api/` already sits at the hard Vercel Hobby ceiling of **12/12** serverless functions, renaming `api/analytics.ts` -> `api/pulse.ts` keeps total functions at **12/12** (zero ceiling violation) and works seamlessly in local Vite dev middleware (`vite.config.ts`) as well as Vercel production.
  - Putting the `/api/analytics` -> `/api/pulse` rewrite rule in `vercel.json` guarantees zero breakage for any stale cached client bundles during deploy rollout.
- **Alternatives considered**:
  - *Keep `api/analytics.ts` and add a second proxy file (`api/pulse.ts`)*: Rejected because adding a 13th file breaks the Vercel Hobby 12-function limit (`Constitution §V`).
  - *Use `/api/telemetry` or `/api/metrics`*: Rejected because filter lists explicitly include `/telemetry` and `/metrics` substrings.
  - *Write directly from browser to Supabase PostgREST*: Rejected because it exposes RPC write surface directly without idempotency enforcement, fails Safari CORS/adblock checks in some environments, and cannot batch/purge Upstash Redis dashboard cache cleanly.

---

## R2 — Mobile Safari / iOS / In-App WebView Reliable Transport & Queue

- **Decision**:
  1. Remove the artificial 120ms `delay()` in `src/lib/dbService.ts` (`toggleWishlist`, `toggleFollowShop`) and auto-initialize a missing `guest_user` row synchronously so the first heart tap never returns `[]` or forfeits iOS Safari's transient user-activation window.
  2. Centralize product save/un-save tracking inside `src/lib/useSavedProducts.ts` (`toggle`) and shop save/un-save tracking inside `src/lib/useSavedStores.ts` (`toggle`), plus cover direct `toggleWishlist`/`toggleFollowShop` calls in `src/views/UserProfile.tsx`. Remove duplicate per-component tracking from `SaveButton.tsx` so `Wishlist.tsx` (remove `X` button), `Products.tsx`, `Homepage.tsx`, `ProductDetail.tsx`, `ShopDisplay.tsx`, and `UserProfile.tsx` share one guaranteed source of truth.
  3. Implement a persistent FIFO event queue (`ti_pulse_queue_v1` in `localStorage`, backed by an in-memory fallback when Safari Private Mode or restricted in-app WebViews throw quota/security exceptions), bounded at 100 events and 7-day TTL.
  4. Active flushes debounce bursts by 350ms and use `fetch("/api/pulse?op=sync", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true })`, dequeuing **only** `acceptedIds` and `deduplicatedIds` confirmed by HTTP `200 OK`. Failed/offline flushes schedule bounded exponential backoff retries (`2s`, `5s`, `15s`, `30s`) and auto-flush on `online`, `visibilitychange -> visible`, `pageshow` (`bfcache` restore), and next app boot.
  5. Teardown flushes (`visibilitychange -> hidden`, `pagehide`, and external `outbound_click` navigation) dispatch `navigator.sendBeacon("/api/pulse?op=sync", JSON.stringify(batch))` using plain string (`text/plain;charset=UTF-8`, **never** `Blob("application/json")`), and `api/pulse.ts` safely parses both pre-parsed JSON objects and raw string bodies (`typeof req.body === "string"`).
- **Rationale**:
  - Calling `navigator.sendBeacon` with `Blob("application/json")` causes iOS Safari / WebKit to silently discard background requests (while still returning `true` to JS, preventing fallback) or trigger CORS/content-type issues. Passing a plain string sends a `text/plain` simple request that WebKit reliably transmits on app-switch or tab close, while `fetch(..., { keepalive: true })` handles all in-page events with real server acknowledgement.
  - Centralizing tracking inside `useSavedProducts` and `useSavedStores` fixes missing tracking on `Wishlist.tsx` removal and `Lưu shop` buttons permanently without leaving future UI surfaces vulnerable.
- **Alternatives considered**:
  - *Keep `navigator.sendBeacon` with `Blob` as primary transport for all events*: Rejected because `sendBeacon` returns `true` on queue acceptance rather than network confirmation, masking Safari drops and preventing retry guarantees.
  - *Synchronous-only `fetch` without queue*: Rejected because 3G/4G elevator drops, cold starts, or instant app-switches after tapping outbound links still drop unbuffered events.

---

## R3 — Server-Side Exactly-Once Idempotency & Atomic Rollups

- **Decision**:
  - Attach a client-generated UUID v4 `eventId` to every `TrackingPayload`.
  - Claim each `eventId` atomically on the server via Postgres `try_claim_event_id(p_event_id)` backed by `analytics_processed_events (event_id text PRIMARY KEY, created_at timestamptz)` (with fast Upstash Redis `SET pulse:evt:<id> 1 NX EX 86400` pre-check and graceful non-blocking fallback if migration `00025` is not yet applied).
  - Replace all Read-Modify-Write JavaScript updates on `analytics_daily_metrics` in `api/pulse.ts` with a single atomic Postgres RPC `upsert_daily_metrics_atomic(...)` executing `INSERT INTO analytics_daily_metrics (...) ON CONFLICT (metric_date) DO UPDATE SET ...`.
  - Add `shops.favorite_count integer NOT NULL DEFAULT 0` and RPC `increment_shop_favorite(p_shop_id uuid, p_delta integer)` alongside `click_events.event_id` partial unique index.
  - Fix `wishlist_toggle` logging so `delta === -1` records `wishlist_remove` instead of `wishlist_add` (and never increments `wishlist_engagements`).
- **Rationale**:
  - Eliminates lost updates when a mobile visitor rapidly hearts 6+ products in seconds or concurrent traffic hits the same daily row.
  - Fixes the silent bug where `product_view`, `wishlist_toggle`, or `outbound_click` arriving as the first event of a new calendar day (before any `page_view`) failed to update `analytics_daily_metrics` because no `INSERT` branch existed.
  - Guarantees at-least-once delivery + exactly-once counting even if `sendBeacon` and next-load retry overlap.
- **Alternatives considered**:
  - *In-memory serverless locking or Redis-only counters*: Rejected because Vercel serverless instances are stateless across concurrent invocations, and Redis keys without Postgres persistence risk counter drift if evicted.

---

## R4 — Vietnam Timezone (UTC+7), Session Semantics & Funnel/Leaderboard Accuracy

- **Decision**:
  - Compute all `metric_date` strings (both client `metricDateVn` hint and server `toVietnamDateString(date)` fallback) using `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })` (`YYYY-MM-DD`). Align server `period` filters (`today`, `7d`, `30d`, `month`, `custom`) to Vietnam calendar dates (UTC+7).
  - Introduce explicit `session_start` event managed via `ti_session_state` (`sessionId`, `lastActivityAt`, `sessionDateVn`) in `sessionStorage` with in-memory fallback (30-minute inactivity timeout or VN midnight rollover).
    - `session_start` increments `total_visitors` (+1) and either `new_visitors` (+1) or `returning_visitors` (+1), plus device and traffic source buckets **once per session**.
    - `page_view` increments `total_page_views` (+1) and `catalog_browsers` (once per session when browsing `/products` or `/stores`, or per view consistently without corrupting visitor totals).
  - Read `ti_visitor_ever` once on session initialization rather than mutating it inside `checkIsNewVisitor()` on every single event (solving deep-link concurrent `page_view` + `product_view` race).
  - Remove artificial `Math.min(stage4, outboundConversions)` cap in conversion funnel calculation so visitors who contact a shop directly from a product/shop page without hearting a product first still appear accurately in Stage 5 (`outbound`).
  - Filter Top 10 leaderboards (`topProductsViewed`, `topProductsFavorited`, `topShops`) to `.eq("status", "published")` (plus `product_hidden = false`, `shop_hidden = false` for products) and `.gt(metricCol, 0)`.
  - Update `AnalyticsDashboard.tsx` refresh control (`Làm mới dữ liệu`) to call `&purge=true` with `cache: "no-store"` so Redis (`s-maxage`) and browser cache are bypassed on demand.
- **Rationale**: Eliminates the 7-hour UTC midnight drift, keeps `total_visitors = new_visitors + returning_visitors`, ensures funnel Stage 5 reflects true shop referrals, removes draft/hidden/0-count noise from Top 10 cards, and lets admins verify live test taps immediately.
- **Alternatives considered**:
  - *IP-based session hashing on server*: Rejected to stay privacy-first (no PII/IP storage) as committed in Tí Coolture Privacy Policy and Constitution/SRS.

---

## R5 — Bot & Internal Traffic Exclusion

- **Decision**:
  - Apply deterministic User-Agent screening (`isLikelyBot`) on both client (`src/lib/analytics.ts`) and server (`api/pulse.ts`) covering common crawlers, link-preview bots (`Googlebot`, `Bingbot`, `facebookexternalhit`, `Zalo`, `TelegramBot`, `WhatsApp`, `Slackbot`, `Twitterbot`, `Applebot`, `HeadlessChrome`, `Playwright`), ignoring automated hits cleanly (`{ ok: true, skippedBot: true }`).
  - Exclude non-customer routes (`/portal`, `/admin`, `/auth`, `/lab`) from `AnalyticsPageTracker` and `clarity.ts`.
  - Guard `trackOutboundClick` in `src/views/ShopDisplay.tsx` behind `if (!isPreview)` and track fallback `mailto:` `"Liên hệ shop"` clicks when `!isPreview`.
- **Rationale**: Prevents admin curation work, shop portal previews, and automated crawlers from inflating customer traffic and outbound conversion counts.
- **Alternatives considered**:
  - *Database trigger filtering bots after insert*: Rejected because ignoring bots at edge/client saves Supabase RPC calls and keeps `analytics_daily_metrics` clean without retroactive cleanup scripts.

---

## R6 — Microsoft Clarity Zero-Dependency Integration & Privacy Compliance

- **Decision**:
  - Create a zero-dependency typed loader `src/lib/clarity.ts` wrapping the official async Microsoft Clarity bootstrap script (`https://www.clarity.ms/tag/${projectId}`).
  - Activate Clarity strictly when ALL guards pass: `import.meta.env.PROD`, `VITE_CLARITY_PROJECT_ID` is non-empty, non-localhost, `!isLikelyBot()`, and current route is public (not `/portal`, `/admin`, `/auth`, `/lab`). Stop/skip tracking if a visitor navigates into `/portal` within the same SPA session and mark `.portal-root` with `data-clarity-mask="true"`.
  - Add `data-clarity-mask="true"` to sensitive applicant fields (email, phone/Zalo, tax/personal contact inputs) in `src/views/OpenShop.tsx` and `src/components/PartnerApplyModal.tsx`.
  - Emit structured Clarity tags/events (`clarityTag`, `clarityEvent`) on public journeys (`wishlist_add`, `wishlist_remove`, `shop_save`, `shop_unsave`, `outbound_click`, `device_type`, `page_category`) safely wrapped in `try/catch` so ad-blocked/offline environments never throw console or runtime errors.
  - Update bilingual Privacy Policy in both `src/components/PolicyContent.tsx` and `public/privacy.html` (Vietnamese + English) to document Microsoft Clarity UX telemetry transparently while keeping Google OAuth `Limited Use` disclosures strictly untouched.
- **Rationale**: Zero npm bundle bloat (~1KB wrapper), immune to Clarity script blocking on client (`typeof window.clarity === "function"` guards), respects admin/merchant privacy, and keeps Google OAuth crawler verification intact.
- **Alternatives considered**:
  - *Install `@microsoft/clarity` npm package*: Unnecessary extra dependency when Microsoft's snippet + typed `window.clarity` shim gives exact conditional control over lazy/route-gated initialization without pre-loading on `/portal` or dev environments.
  - *Inject Clarity `<script>` unconditionally in `index.html`*: Rejected because it would start recording `/portal` admin/shop sessions and `/lab` internal pages before React mounts.
