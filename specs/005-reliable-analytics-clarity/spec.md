# Feature Specification: Reliable Cross-Device Analytics & Microsoft Clarity UX Insights

**Feature Branch**: `005-reliable-analytics-clarity`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "OK, hãy dùng Microsoft clarity. Xin lưu ý: data từ người dùng trên điện thoại hay là bất cứ thiết bị gì thì cũng phải được đếm chuẩn và xử lý đàng hoàng. Đừng đề tình trạng lượt truy cập hoặc lượt tim, lượt lưu không được tính vào oan uổng. Hãy overthink mọi trường hợp để cover all bases"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Zero-Loss Cross-Device Saving & Interaction Counting (Priority: P1)

As a platform administrator and partner shop curator, I want every visitor interaction—product saves (hearts), product un-saves, shop saves/follows, product detail views, shop page views, search queries, and outbound shop contact clicks—from any device (mobile phones, tablets, desktops, and in-app browsers) to be reliably counted and reflected in the Admin Dashboard without silent drops, even when visitors are not signed in or use ad/tracker blockers.

**Why this priority**: Currently, mobile visitors can tap the heart icon and see items saved locally on their phone while the server counter and Admin Dashboard remain at zero. Losing real visitor engagement distorts product popularity rankings and under-reports traffic and leads generated for partner shops.

**Independent Test**: From an iOS Safari browser, an Android mobile browser, an in-app social browser (e.g., Facebook/Zalo), a browser with tracker/ad blocking active, and a desktop browser, browse products and shops, save/un-save items across all save surfaces, click outbound shop channels, and verify that every counter in the Admin Dashboard increases/decreases accurately to match the actual user actions.

**Acceptance Scenarios**:

1. **Given** an anonymous visitor on a mobile device (including iOS Safari or an in-app browser such as Zalo, Facebook, Instagram, or TikTok) with or without content blockers enabled, **When** they tap the heart button on a product card or product detail page, **Then** the item saves locally immediately AND the product's save count and daily save engagement metric increment reliably on the server.
2. **Given** a visitor who saves products or shops from any entry point (homepage collections, product catalog, shop storefront, product detail page, wishlist removal button, or user profile), **When** they add or remove a product or shop from their saved list, **Then** both the local saved list and server engagement counters stay synchronized in the correct direction (+1 on save, -1 on un-save without dropping below zero).
3. **Given** a visitor contacting a partner shop via any available channel (Instagram, TikTok, Facebook, Threads, Shopee, Zalo, website, or direct email link) from either a product detail page or a shop storefront, **When** they click to connect or message the shop, **Then** the outbound referral click is counted for that shop, channel, and day before the external app or tab takes focus.

---

### User Story 2 - Resilient Delivery Under Flaky Networks, Rapid Taps & Abrupt Exits (Priority: P1)

As a platform administrator, I want engagement tracking to survive unstable mobile internet connections, rapid multi-item saving bursts, immediate app switching, and sudden tab/browser closures without losing actions or double-counting retried actions.

**Why this priority**: Real mobile shopping behavior involves rapidly hearting multiple items in seconds, browsing on elevators or weak 3G/4G connections, or switching directly out of the browser into Instagram/Zalo the instant an item is tapped. A fire-and-forget tracking attempt loses data in all of these moments.

**Independent Test**: Rapidly heart 6 different products within 5 seconds on a throttled/offline mobile connection, restore network connectivity, close and reopen the browser, and verify that all 6 distinct saves arrive cleanly with exact counts (+1 each, zero lost updates, zero duplicate increments). Also trigger multiple concurrent tracking requests on the same calendar day and verify exact aggregate totals.

**Acceptance Scenarios**:

1. **Given** a visitor whose device temporarily loses network connectivity or whose request is interrupted when closing the browser or switching apps, **When** they perform save, view, or outbound click actions, **Then** unconfirmed actions are buffered safely on the device and automatically retried when connectivity or page activity resumes (with expired old entries cleaned up automatically so device storage stays bounded).
2. **Given** an ambiguous network interruption where the server actually processed an event before the client received confirmation, **When** the client retries sending that buffered action later, **Then** the server recognizes its unique action identifier and deduplicates it so the product/shop counter and daily totals are never incremented twice.
3. **Given** multiple visitors interacting simultaneously or a single visitor tapping 6+ items within a few seconds, **When** their events reach the server concurrently, **Then** daily summary metrics and item counters update atomically so no concurrent update overwrites or erases another.

---

### User Story 3 - Accurate Visitor, Session, Timezone & Conversion Funnel Integrity (Priority: P1)

As a platform administrator, I want visitor counts, returning-visitor metrics, daily date ranges, conversion funnel stages, and top leaderboards in the Admin Dashboard to accurately reflect Vietnam local time and real user behavior, with immediate visibility when I refresh the dashboard.

**Why this priority**: Even when events arrive at the server, inaccurate aggregation (such as counting every page navigation by a returning user as a new "returning visitor", drifting 7 hours across midnight because of UTC day boundaries, zeroing out outbound funnel conversions when users skip wishlisting, or hiding recent updates behind stale caches) misleads curation and marketing decisions.

**Independent Test**: Simulate visits just after midnight Vietnam time (e.g., 00:30 AM GMT+7), multi-page journeys by new and returning visitors, direct deep-link arrivals onto a product page, and direct outbound shop clicks without prior wishlist saves; then press "Làm mới dữ liệu" in the Admin Dashboard and verify all date buckets, session totals, funnel numbers, and published leaderboards match reality.

**Acceptance Scenarios**:

1. **Given** a visitor browsing the site between 00:00 and 06:59 Vietnam local time (UTC+7), **When** the Admin views "Hôm nay" or the daily trend chart, **Then** those interactions are grouped under the correct Vietnam calendar day rather than the previous UTC day.
2. **Given** a returning visitor navigating across 5 pages within a single browsing session, **When** the session is summarized, **Then** page views increment by 5 while the visitor/session count increases by 1 (and total visitors consistently equals new visitors plus returning visitors).
3. **Given** a brand-new visitor arriving via a direct shared link to a product or shop page, **When** the initial page view and product/shop view fire together, **Then** the visitor is accurately classified as a new visitor rather than misclassified as returning due to competing initialization calls.
4. **Given** visitors clicking directly from a product or shop page to contact the shop without hearting the item first, **When** the Admin inspects the conversion funnel, **Then** outbound shop referrals accurately display their real count rather than being artificially capped or zeroed out by the wishlist stage.
5. **Given** products or shops in draft, pending review, hidden, or rejected states (or items with zero engagement), **When** the Admin views Top Viewed Products, Top Favorited Products, or Top Shops leaderboards, **Then** only active published items with genuine activity appear.
6. **Given** an admin manually clicking the refresh action on the dashboard immediately after testing or live user activity, **When** the dashboard reloads, **Then** stale cached summaries are bypassed so the latest counts appear immediately.

---

### User Story 4 - Microsoft Clarity UX Analytics & Mobile Friction Visibility (Priority: P1)

As a platform administrator and UX designer, I want Microsoft Clarity integrated across all public customer-facing pages so I can watch session replays, inspect touch/click heatmaps, and catch mobile dead clicks or rage clicks without impacting page performance or exposing internal portals and private form fields.

**Why this priority**: Aggregate numeric counters tell *how many* actions happened, while Microsoft Clarity shows *why* mobile or desktop users hesitate, mis-tap, or abandon a flow (such as tapping an unresponsive area or struggling with navigation on small screens).

**Independent Test**: Open public customer routes (`/`, `/products`, `/stores`, `/wishlist`) in a browser where Clarity is active and confirm Clarity initializes and logs interactions and custom tags (save product, save shop, outbound contact), while opening `/portal`, authentication views, preview screens, or internal lab routes leaves Clarity completely inactive.

**Acceptance Scenarios**:

1. **Given** a visitor browsing any public customer-facing storefront page in production, **When** the page loads, **Then** Microsoft Clarity initializes cleanly without blocking rendering and captures session replays, scroll depth, heatmaps, dead clicks, and rage clicks for both mobile and desktop sessions.
2. **Given** a visitor performing key high-intent actions (saving a product, saving a shop, clicking an outbound shop link, or submitting a search), **When** those actions occur on a public page, **Then** meaningful custom event markers and device context tags are sent to Clarity so admins can filter session recordings by those journeys.
3. **Given** a shop partner or admin working inside management portals, authentication flows, preview modes, internal design lab pages, or local development builds, **When** those screens are visited, **Then** Microsoft Clarity is NOT activated and does NOT record internal operational sessions.
4. **Given** a visitor entering personal or business details into public forms (such as shop onboarding applications), **When** Clarity records the session, **Then** sensitive text inputs are masked from session playback.
5. **Given** a visitor whose browser blocks third-party analytics scripts, **When** Clarity fails to load, **Then** the storefront renders normally with zero visible or console-breaking errors and first-party counting continues uninterrupted.

---

### User Story 5 - Data Hygiene & Transparent Privacy Disclosure (Priority: P2)

As a platform administrator, I want automated crawlers, social preview bots, and internal management or preview traffic excluded from public customer metrics, and I want our public Privacy Policy (in both Vietnamese and English) to clearly document Microsoft Clarity alongside our anonymous first-party counting practices.

**Why this priority**: Clean analytics prevent inflated or skewed reports from bots and admins testing portals/previews, while accurate bilingual privacy disclosures maintain user trust and stay compliant with third-party verification requirements.

**Independent Test**: Trigger visits from a known crawler user-agent or interact inside the portal preview modal and confirm zero increments to public customer metrics; inspect both the interactive Privacy page and its static crawler version in Vietnamese and English to confirm clear disclosure of Microsoft Clarity session/UX analytics and unchanged Google account Limited Use commitments.

**Acceptance Scenarios**:

1. **Given** traffic from search crawlers, social link-preview fetchers, portal/admin workspaces, preview modals, or internal lab routes, **When** pages load or elements are clicked, **Then** public visitor counts, product/shop views, saves, and outbound conversion metrics are not polluted.
2. **Given** a user or compliance reviewer opening the public Privacy Policy (both interactive and static versions), **When** they read the Vietnamese or English sections, **Then** they see clear disclosure that Microsoft Clarity collects anonymized behavioral interaction signals (clicks, scroll, heatmaps, session replay with sensitive inputs masked) solely to improve site experience, alongside existing anonymous counter and Google account Limited Use disclosures.

---

### Edge Cases

- **iOS Safari & Mobile In-App WebViews (Zalo, Facebook, Instagram, TikTok)**: Asynchronous delays before dispatching tracking calls or reliance on teardown requests with restricted content types can cause browsers to discard requests immediately on tap or app switch. Client interaction dispatch MUST execute synchronously within the tap gesture without artificial delays, and transport MUST survive immediate page backgrounding or navigation.
- **Ad Blockers, Content Blockers & Strict Tracking Prevention (AdGuard, 1Blocker, Brave Shields, Safari ITP)**: Network endpoints containing obvious tracker keywords (such as "analytics" or "track") are commonly blocked on mobile phones even when the site itself works. First-party counting requests MUST use a neutral, non-tracker-keyword application route on the site's own domain so first-party product saves and views are not inadvertently blocked alongside third-party ad networks.
- **Private / Incognito Browsing or Restricted WebView Storage**: Some mobile browsers and embedded WebViews disable or restrict persistent browser storage. When persistent storage fails or throws quota/security errors, the system MUST fall back gracefully in memory so saving items and counting them on the server still succeed during the visit without crashing the page.
- **Offline / Flaky Mobile Networks / Cold Server Timeouts**: If the user taps heart inside an elevator or loses signal before server acknowledgement arrives, the event MUST remain in a local retry buffer and flush automatically on `online` recovery, tab return (`visibilitychange`), page hide (`pagehide`), or next visit, pruning stale entries beyond a maximum age/count limit so storage never overflows.
- **At-Least-Once Delivery vs. Exactly-Once Counting (Deduplication)**: If the server actually commits an event right as the mobile connection drops (before the client sees the server acknowledgement), the client's subsequent retry MUST carry the original event's unique idempotency key so the server skips re-counting and still acknowledges it cleanly so the client clears it from the retry queue.
- **Burst Taps & Concurrent Traffic Race Conditions**: Tapping 6+ products rapidly within 10 seconds or receiving simultaneous visits from multiple users MUST NOT overwrite counters in daily summaries. Daily rollup increments MUST execute atomically on the server.
- **First Interaction of a Calendar Day Not Being a Page View**: If the first event after midnight Vietnam time (UTC+7) is a product view, shop view, wishlist heart, or outbound click (for instance, from an already-open tab), the server MUST create that day's summary record atomically rather than skipping the counter update.
- **Rapid Toggle Spam & Zero Floor**: Rapidly tapping save -> un-save -> save on the same product MUST keep the local saved state and server delta strictly synchronized, and un-saving an item saved long ago (whose counter started at 0) MUST never drive the product's favorite count below 0.
- **Un-Saving from Wishlist Page & User Profile**: Removing a saved product via the remove button on the wishlist page or removing a product/shop on the user profile page MUST emit the decrement (-1) event just like un-hearting on a card, and un-saving MUST NOT record a false "wishlist add" log entry.
- **Saving & Un-Saving Shops ("Lưu shop")**: Toggling "Lưu shop" on a shop's page or removing a saved shop on the wishlist or user profile page MUST record shop-save engagement reliably so shop popularity is measurable alongside product favorites.
- **Outbound Contact Email Fallback & Preview Safety**: Clicking the fallback "Liên hệ shop" email link when a shop has no social links MUST count as an outbound conversion on live shop pages, while clicking any contact channel inside Merchant Portal Preview mode MUST NOT inflate live shop outbound counts.
- **Browser Back/Forward Cache Restores**: When mobile browsers restore a page from back/forward cache via swipe-back, any previously queued events must remain valid and page navigation tracking must accurately reflect the restored route without getting stuck on a stale state.
- **Deep-Link First-Time Landing**: When a first-time user opens a shared product or shop link directly, concurrent `page_view` and `product_view`/`shop_view` triggers MUST agree on the session's "new visitor" classification during that first session rather than marking one new and the other returning.
- **Missing Clarity Configuration**: If the Microsoft Clarity project identifier environment variable is omitted (e.g., local dev or staging without Clarity configured), the site MUST skip loading Clarity cleanly without network errors or console warnings.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST reliably deliver first-party engagement events (page view, session start, product view, shop view, product save/un-save, shop save/un-save, outbound shop contact click, and search query) from all modern desktop browsers, mobile browsers (iOS Safari, Android Chrome), and social in-app WebViews without depending on blocked third-party tracker domains or tracker-named network paths.
- **FR-002**: System MUST execute local state persistence and tracking event enqueueing immediately upon user interaction with zero artificial blocking delays that could forfeit browser gesture activation on mobile devices.
- **FR-003**: System MUST buffer unacknowledged tracking events locally (with graceful in-memory fallback when persistent browser storage is unavailable) and automatically retry delivery across connectivity changes, tab visibility changes, page lifecycle exits, and subsequent visits, subject to bounded queue size and expiration age.
- **FR-004**: Every tracked interaction event MUST carry a unique client-generated event identifier so the server enforces idempotent, exactly-once counting even when events are retried due to ambiguous network failures.
- **FR-005**: System MUST track product saves and un-saves consistently across every UI surface where products can be saved or removed (homepage showcases, product catalog, shop storefronts, product detail pages, wishlist removal buttons, and user profile lists), ensuring un-saves decrement counts without recording misleading save-add entries and never dropping counts below zero.
- **FR-006**: System MUST track shop saves and un-saves ("Lưu shop") across shop pages, wishlist removal buttons, and user profile lists.
- **FR-007**: System MUST track all outbound shop contact conversions (social platforms, messaging channels, website links, and email fallback buttons) on live product and shop pages while strictly excluding clicks performed inside preview modes.
- **FR-008**: Server aggregation MUST perform all daily summary increments, device/source breakdowns, product counters, and shop counters using atomic database operations so concurrent requests and rapid burst interactions never lose updates.
- **FR-009**: Server daily summary updates MUST ensure the calendar-day record exists before applying any metric increment (including product views, shop views, saves, and outbound clicks), never silently dropping the first event of a day when it arrives before a page view.
- **FR-010**: System MUST group all daily reporting periods ("Hôm nay", "7 ngày qua", "30 ngày qua", "Tháng này", and daily chart series) according to Vietnam local time (UTC+7).
- **FR-011**: System MUST track unique visitor sessions per visit rather than incrementing visitor counts on every route change, accurately distinguish new vs. returning visitors across concurrent initial events in a session (such as deep-link arrivals), and keep total visitors equal to new visitors plus returning visitors.
- **FR-012**: Conversion funnel reporting MUST calculate outbound shop conversions independently of intermediate wishlist actions so visitors who contact a shop directly without saving to wishlist are accurately counted in the final funnel stage.
- **FR-013**: Top leaderboards (Top Viewed Products, Top Favorited Products, Top Shops) MUST include only active published products/shops with genuine activity (> 0 relevant count) and exclude draft, pending, hidden, or rejected records.
- **FR-014**: Manual refresh triggered by an admin in the dashboard MUST bypass short-lived summary caches so newly recorded events are immediately visible.
- **FR-015**: System MUST exclude non-customer traffic—including management portals, authentication routes, preview modes, internal testing/lab pages, automated search crawlers, and social link-preview bots—from first-party analytics metrics.
- **FR-016**: System MUST integrate Microsoft Clarity on production public customer-facing pages when a Clarity project identifier is configured, enabling session replays, heatmaps, dead-click detection, and rage-click detection across mobile and desktop devices.
- **FR-017**: System MUST NOT load or initialize Microsoft Clarity on management portals, authentication screens, preview modes, internal test/lab pages, or non-production/local development environments, and MUST gracefully no-op if Clarity is unconfigured or blocked by a user's browser.
- **FR-018**: System MUST tag key public user actions (saving a product, saving a shop, clicking an outbound shop channel, and device category) inside Microsoft Clarity for session filtering while ensuring sensitive form inputs (such as shop application contact fields) are masked.
- **FR-019**: System MUST update the public Privacy Policy (both Vietnamese and English versions, across both the interactive route and static crawler fallback documents) to disclose Microsoft Clarity UX telemetry transparently without altering Google account Limited Use compliance statements.
- **FR-020**: All server endpoints serving tracking and reporting MUST stay strictly within the project's existing hosting serverless function limit (maximum 12 deployed endpoint handlers) and continue operating safely without breaking compatibility with existing stored records.

### Key Entities

- **Visitor Session**: Represents a distinct browsing session on a device, capturing session identity, whether the visitor is new or returning within the day/period, device form factor (mobile, tablet, desktop), and acquisition source (direct, organic, social, referral).
- **Tracked Interaction Event**: Represents a single discrete customer action with a globally unique event identifier for deduplication, event type (session/page view, product view, shop view, product save/un-save, shop save/un-save, outbound conversion, search query), target item/shop reference, device type, and timestamp in UTC+7.
- **Daily Performance Summary**: Represents atomic daily rollups indexed by Vietnam calendar date (UTC+7), aggregating total visitors, new vs. returning visitors, total page views, device distribution, traffic source breakdown, funnel stage progressions, and outbound referrals by platform.
- **Product & Shop Engagement Counters**: Persistent cumulative counts on published products (views, favorites) and published shops (views, outbound contact clicks, saves) updated atomically in step with deduplicated events.
- **UX Session Recording (Microsoft Clarity)**: External anonymized behavioral recording session tied only to public customer routes with sensitive input masking and custom journey tags for product saves, shop saves, and outbound shop contacts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of product save/un-save, shop save/un-save, view, and outbound contact actions triggered on test mobile devices (iOS Safari, Android Chrome, and in-app social browsers) under both normal and tracker-blocking conditions are accurately reflected in Admin Dashboard counts within 5 seconds of network availability.
- **SC-002**: During rapid multi-item saving bursts (e.g., saving 10 products consecutively within 10 seconds) or offline-then-online recovery scenarios, zero valid actions are dropped and duplicate retry attempts produce 0% counter inflation (exact 1:1 count parity between device saved state and server totals).
- **SC-003**: Daily visitor and page view totals in the Admin Dashboard maintain consistent mathematical integrity (`Total Visitors = New Visitors + Returning Visitors`, `Page Views >= Total Visitors`) across multi-page sessions and cross-midnight (00:00–07:00 UTC+7) traffic.
- **SC-004**: Outbound conversion funnel stage counts accurately match 100% of verified shop channel clicks, even when visitors contact shops without first saving items to wishlist.
- **SC-005**: Clicking the manual refresh control in the Admin Dashboard surfaces newly recorded live interactions within 3 seconds without waiting for cache expiration.
- **SC-006**: 0% of automated crawler hits, internal portal operations, or preview modal clicks appear in public traffic/engagement totals or trigger Microsoft Clarity recordings.
- **SC-007**: Microsoft Clarity captures 100% of non-blocked production customer journeys across public storefront routes with custom interaction tags visible in Clarity filters and 0 masked-input leaks or script-blocked page errors.
- **SC-008**: All existing application pages load and respond with zero unhandled runtime errors and maintain the existing serverless deployment function ceiling (`<= 12` endpoints).

## Assumptions

- **Clarity Project ID Configuration**: Microsoft Clarity tracking requires a valid Clarity Project ID provided via public environment configuration (created at `clarity.microsoft.com` by the project owner); when absent (e.g., local development), Clarity safely stays disabled.
- **Cross-Browser Guest Wishlists Remain Local-First**: Guests continue saving wishlists without mandatory login; reliability improvements apply specifically to synchronizing anonymous behavioral counts/events to the backend and Clarity without forcing guest account creation.
- **Time Horizon of Historical Data**: Fixes apply to newly recorded interactions going forward (historical lost mobile events that never reached the server before this change cannot be retroactively recovered, while existing database counts remain preserved).
- **Privacy Policy Sync**: Public legal disclosure applies to both the interactive web page and static crawler-facing legal documents so automated compliance crawlers and human visitors see identical Clarity disclosures alongside existing Google Account Limited Use terms.
- **Hosting Constraints**: All server endpoint changes consolidate or reuse existing route files to stay strictly within the hosting plan's 12-function ceiling.
