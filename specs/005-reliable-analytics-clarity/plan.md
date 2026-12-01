# Implementation Plan: Reliable Cross-Device Analytics & Microsoft Clarity UX Insights

**Branch**: `005-reliable-analytics-clarity` | **Date**: 2026-12-01 | **Spec**: [spec.md](file:///c:/Users/vnLocLeE/Code/ti-coolture/specs/005-reliable-analytics-clarity/spec.md)  
**Input**: Feature specification from `/specs/005-reliable-analytics-clarity/spec.md`

## Summary

Eliminate silent drops of mobile/desktop visitor counts, product/shop saves, views, and outbound shop referrals by replacing adblock-prone `/api/analytics?action=track` + delayed `Blob` `sendBeacon` with:
1. A neutral first-party endpoint (`/api/pulse`, renamed from `api/analytics.ts` to keep total Serverless Functions strictly at `12/12`, with backwards-compatible `vercel.json` rewrite for `/api/analytics`).
2. Zero-delay local toggle actions + persistent FIFO retry queue (`localStorage` with in-memory fallback for Incognito/WebViews) using `fetch(..., { keepalive: true })` for active batches and plain-text `sendBeacon` on lifecycle exits.
3. Server-side UUID `eventId` deduplication (`try_claim_event_id`) + atomic PostgreSQL daily rollups (`upsert_daily_metrics_atomic`) aligned to Vietnam timezone (`Asia/Ho_Chi_Minh`, UTC+7), distinct `session_start` vs. `page_view` accounting, un-capped outbound funnel stage, published/active leaderboards, and Admin cache purge on manual refresh.
4. Conditional, zero-dependency Microsoft Clarity UX analytics integration (`src/lib/clarity.ts`) strictly active on public production storefront routes with input masking, custom journey tags, and bilingual Privacy Policy synchronization.

## Technical Context

**Language/Version**: TypeScript `~5.8.2`, React `19.0.1`, Vite `6.2.3`, Node.js ESM (`@vercel/node` `5.1.7`)  
**Primary Dependencies**: `@supabase/supabase-js` `2.49.1`, `@upstash/redis` `1.39.0`, `react-router-dom` `7.18.1`, `tailwindcss` `4.1.14` (zero extra npm runtime dependencies needed for Microsoft Clarity)  
**Storage**: Supabase PostgreSQL (`analytics_daily_metrics`, `analytics_processed_events`, `click_events`, `search_logs`, `products`, `shops`), Upstash Redis REST cache, Client `localStorage` / `sessionStorage` with in-memory fallback  
**Testing**: `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), `@playwright/test` `1.62.1` E2E & mobile WebKit/Chromium emulation, manual HTTP/curl idempotency verification  
**Target Platform**: Web SPA + Vercel Hobby Serverless Functions (desktop browsers, iOS Safari, Android Chrome, Zalo/Facebook/Instagram/TikTok in-app WebViews)  
**Project Type**: Full-stack Vite React SPA + Vercel Serverless API (`/api`) + Supabase Postgres migrations  
**Performance Goals**: `< 5ms` synchronous UI tap-to-enqueue latency on product/shop save actions (down from 120ms artificial delay); zero main-thread blocking from Clarity async script  
**Constraints**: Maximum 12 Serverless Functions in `api/` (Vercel Hobby cap); strict TypeScript (`tsc --noEmit` 0 errors); zero forbidden `"xưởng"` terminology (always `"shop"`); backwards-compatible DB schema + defensive API fallbacks  
**Scale/Scope**: ~25 files touched/added across SQL migration, API handler, frontend tracking/Clarity libs, public shop/product/wishlist views, Admin Dashboard, legal policies, and environment templates

## Constitution Check

*GATE: Evaluated both Pre-Design (before Phase 0) and Post-Design (after Phase 1).*

| Principle | Pre-Design Status | Post-Design Status | Verification Notes |
| :--- | :--- | :--- | :--- |
| **I. Strict Type Safety & Clean Architecture** | PASS | PASS | Shared payload types strictly declared in `src/types.ts`; tracking logic isolated in `src/lib/analytics.ts` and `src/lib/clarity.ts`, centralized inside hooks `useSavedProducts.ts` & `useSavedStores.ts` rather than UI components. |
| **II. Verification & Test-First Quality Gates** | PASS | PASS | `npm run lint` (`tsc --noEmit`), `npm run build`, Playwright mobile/desktop E2E & offline queue verification planned in `quickstart.md`. |
| **III. Schema Evolution & Resilient Fallbacks** | PASS | PASS | Incremental migration `00025_reliable_analytics_and_shop_saves.sql` adds only nullable/defaulted columns, additive enum values, new `analytics_processed_events` table, and atomic RPCs; `api/pulse.ts` retains defensive fallbacks if migration isn't applied yet. |
| **IV. Ubiquitous Terminology (Enforce "shop")** | PASS | PASS | Audited all specs, contracts, data models, UI copy, and devlogs for zero instances of forbidden word (strictly uses `"shop"`). |
| **V. Infrastructure & Resource Guardrails** | PASS | PASS | Renaming `api/analytics.ts` -> `api/pulse.ts` maintains exact `12/12` serverless files; Upstash Redis + Edge CDN cache retained for dashboard overview with explicit `?purge=true` bypass on Admin Refresh; zero bundle bloat from Clarity loader. |
| **VI. Continuous DevLog & Self-Correction** | PASS | PASS | `devlog/2026-12-01.md` captures full client/server root-cause audit, architectural decisions, and post-mortem retrospectives. |
| **UI Constraint (`/about` protection)** | PASS | PASS | No links added to `/about`; public Privacy Policy preserves Google OAuth `Limited Use` compliance verbatim. |

## Project Structure

### Documentation (this feature)

```text
specs/005-reliable-analytics-clarity/
├── plan.md                      # This implementation plan
├── spec.md                      # Feature requirements & acceptance criteria
├── research.md                  # Phase 0 architectural & transport decisions
├── data-model.md                # Phase 1 DB migration, RPCs, TS contracts & client queue schema
├── quickstart.md                # Part A: 5-min Clarity setup guide + Part B: End-to-End validation steps
├── contracts/
│   └── pulse-api.yaml           # OpenAPI 3.1 contract for POST /api/pulse?op=sync & GET /api/pulse?op=report
├── checklists/
│   └── requirements.md          # Spec quality validation checklist
└── tasks.md                     # Phase 2 output (/speckit-tasks command - not created by /speckit-plan)
```

### Source Code (repository root)

```text
supabase/
└── migrations/
    └── 00025_reliable_analytics_and_shop_saves.sql   # New: shops.favorite_count, processed_events, atomic RPCs, enums

api/                                                  # Strictly 12/12 serverless functions preserved!
├── pulse.ts                                          # Rename of api/analytics.ts: idempotency, atomic rollups, UTC+7, bot filter
├── catalog.ts
├── admin/ ... (4 files)
└── portal/ ... (6 files)

vercel.json                                           # Rewrite /api/analytics -> /api/pulse before /api/(.*)
.env.example                                          # Document optional VITE_CLARITY_PROJECT_ID

public/
└── privacy.html                                      # Bilingual static crawler fallback adding Microsoft Clarity disclosure

src/
├── types.ts                                          # Add eventId, sessionId, metricDateVn, session_start, shop_save_toggle, email
├── App.tsx                                           # Route exclusion (/portal, /admin, /auth, /lab), session_start, bfcache, Clarity init
├── components/
│   ├── SaveButton.tsx                                # Simplified: delegate toggle + tracking solely to useSavedProducts()
│   ├── PartnerApplyModal.tsx                         # Add data-clarity-mask="true" on applicant email/phone inputs
│   ├── PolicyContent.tsx                             # Sync bilingual Clarity disclosure alongside Google OAuth Limited Use
│   └── admin/
│       └── AnalyticsDashboard.tsx                    # Query /api/pulse?op=report, support &purge=true on Refresh, cache: "no-store"
├── lib/
│   ├── analytics.ts                                  # Rewrite: /api/pulse?op=sync, FIFO queue + memory fallback, fetch keepalive + plain-text beacon, bot filter, VN date
│   ├── clarity.ts                                    # New: conditional async Microsoft Clarity loader, masking, clarityEvent/clarityTag
│   ├── dbService.ts                                  # Remove 120ms delay in toggleWishlist/toggleFollowShop; auto-init guest row if missing
│   ├── useSavedProducts.ts                           # Centralize trackWishlistToggle + clarityEvent on save/unsave across ALL surfaces
│   └── useSavedStores.ts                             # Centralize trackShopSaveToggle + clarityEvent on save/unsave across ALL surfaces
└── views/
    ├── Wishlist.tsx                                  # Ensure product/shop unsave routes cleanly through hook tracking
    ├── ShopDisplay.tsx                               # Track mailto fallback when !isPreview; guard social outbound clicks against isPreview
    ├── UserProfile.tsx                               # Track wishlist & follow-shop toggles performed directly from profile page
    ├── OpenShop.tsx                                  # Add data-clarity-mask="true" on sensitive email/phone inputs
    └── Portal.tsx                                    # Add data-clarity-mask="true" defense-in-depth on .portal-root
```

**Structure Decision**: Retain the single Vite SPA + Vercel Serverless `/api` monolith structure. Consolidating `api/analytics.ts` -> `api/pulse.ts` avoids creating a 13th serverless file while neutralizing adblock filter rules, and centralizing tracking inside `useSavedProducts` / `useSavedStores` eliminates per-view tracking omissions.

## Complexity Tracking

No Constitution Check violations. No complexity exceptions required.
