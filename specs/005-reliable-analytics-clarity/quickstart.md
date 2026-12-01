# Quickstart & Validation Guide: Reliable Analytics & Microsoft Clarity

**Feature**: `005-reliable-analytics-clarity` | **Date**: 2026-12-01  
**Plan**: [plan.md](file:///c:/Users/vnLocLeE/Code/ti-coolture/specs/005-reliable-analytics-clarity/plan.md)

---

## Part A: Hướng dẫn nhanh Setup Microsoft Clarity (5 phút)

Làm đúng 7 bước dưới đây để bật Microsoft Clarity cho Tí Coolture (miễn phí 100%, không giới hạn traffic):

1. **Đăng nhập Clarity:** Truy cập `https://clarity.microsoft.com/` -> chọn **Sign in** bằng tài khoản Microsoft hoặc Google (khuyên dùng email quản trị chung của Tí Coolture).
2. **Tạo Project mới:** Bấm **Add new project**:
   - **Name:** `Tí Coolture`
   - **Website URL:** `https://ticoolture.vn`
   - **Website category:** Chọn `E-commerce` hoặc `Shopping` -> bấm **Add new project**.
3. **Lấy Project ID:** Vào **Settings -> Overview** (hoặc ngay màn hình *Get tracking code*):
   - Copy chuỗi **Project ID** (dạng ~10 ký tự chữ & số, ví dụ `p7x9k2m4ab`).
   - *Lưu ý:* **KHÔNG cần tự chép đoạn `<script>` dán vào HTML** — code ứng dụng đã tự nạp script có điều kiện (chỉ chạy ở trang khách hàng production, tự tắt ở `/portal`, `/lab` và local dev).
4. **Cấu hình che thông tin nhạy cảm (Masking):**
   - Trong Clarity, vào **Settings -> Masking** -> chọn **Balanced** (che sẵn mọi ô nhập liệu/form). Code web cũng đã gắn thêm `data-clarity-mask="true"` bảo vệ 2 lớp cho form đăng ký shop và Portal.
5. **Chặn IP nội bộ team (Khuyên dùng):**
   - Vào **Settings -> IP blocking** -> thêm IP Wi-Fi văn phòng hoặc IP cá nhân của team để tránh tự xem lại thao tác test của team mình.
6. **Gắn biến môi trường trên Vercel:**
   - Mở **Vercel Dashboard** -> Project `ti-coolture` -> **Settings -> Environment Variables**:
     - Key: `VITE_CLARITY_PROJECT_ID`
     - Value: `<Project_ID_bạn_vừa_copy>`
     - Environments: Chỉ tick **Production** (không cần tick Development để tránh gửi data rác khi code local).
7. **Redeploy & Kiểm tra:**
   - Redeploy bản Production trên Vercel (bắt buộc vì biến `VITE_*` được nhúng lúc build).
   - Mở `https://ticoolture.vn` bằng tab ẩn danh / điện thoại, lướt thử 1–2 sản phẩm và bấm tim.
   - Quay lại `clarity.microsoft.com` -> mục **Recordings** (Live recordings xuất hiện sau ~1–5 phút; **Heatmaps** và **Insights** xuất hiện sau ~30–120 phút khi có đủ lượt xem).

---

## Part B: Validation Scenarios (Kiểm thử End-to-End)

### 1. Prerequisites
- Apply database migration `supabase/migrations/00025_reliable_analytics_and_shop_saves.sql` in Supabase SQL Editor.
- Verify environment variables (`.env.local` and Vercel): `VITE_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and `VITE_CLARITY_PROJECT_ID` (for Production).
- Run strict typecheck & build gates:
  - `npm run lint` (`tsc --noEmit` -> 0 errors)
  - `npm run build` (`vite build` -> 0 errors)

### 2. Mobile & AdBlocker Reliability Check (`SC-001`)
1. Open `https://ticoolture.vn` on iOS Safari with a content blocker enabled (e.g., AdGuard / 1Blocker) or Brave Mobile, and in Zalo/Facebook in-app browser.
2. Open DevTools / Network Inspector (or verify in Admin Dashboard right after):
   - Requests go to `/api/pulse?op=sync` (zero requests blocked as `/api/analytics`).
3. Tap heart on **3 different products**, tap **"Lưu shop"** on a shop page, and click **"Liên hệ shop"** / social link.
4. Immediately navigate to `/portal` -> **Tổng quan** -> click **Làm mới dữ liệu**:
   - All 3 product `favorite_count` increments, shop `favorite_count`, and outbound click count reflect immediately.

### 3. Rapid Burst & Offline Recovery + Deduplication Check (`SC-002`)
1. On `/products`, turn **Offline** in browser DevTools (or Airplane mode on mobile).
2. Rapidly heart **6 products within 5 seconds** (`Saved` badge on header goes up +6; `localStorage.getItem("ti_pulse_queue_v1")` holds queued events with distinct `eventId`s).
3. Restore **Online** connectivity -> wait 2 seconds -> reload page.
4. Check `ti_pulse_queue_v1` is empty (`[]`) and Admin Dashboard reflects **+6** exactly.
5. **Idempotency Replay Test** via terminal against staging/local:
   - `POST /api/pulse?op=sync` twice with identical `eventId` UUID for a `wishlist_toggle` (`+1`).
   - First response returns `acceptedIds: [eventId]`; second response returns `deduplicatedIds: [eventId]`; product `favorite_count` only increased by **1**.

### 4. Wishlist Removal, Funnel & Timezone Integrity Check (`SC-003`, `SC-004`, `SC-005`)
1. On `/wishlist`, click the remove (`X`) button on 1 product and 1 shop -> verify counters decrement by 1 without logging `wishlist_add` or dropping below 0.
2. Open a product detail page directly (skipping wishlist) and click a social/email outbound link -> verify Admin Funnel shows Stage 5 (`outboundConversions >= 1`) without being capped to 0 by Stage 4.
3. Verify `Total Visitors === New Visitors + Returning Visitors` and date buckets match Vietnam calendar dates (UTC+7).
4. In Admin Dashboard, click **Làm mới dữ liệu** (`?op=report&period=today&purge=true`) and confirm `X-Cache: BYPASS` and updated metrics appear immediately.

### 5. Clarity Guardrails & Policy Verification (`SC-006`, `SC-007`, `SC-008`)
1. Navigate to `/portal` and `/lab` on production -> verify `window.clarity` is undefined and zero requests hit `clarity.ms`.
2. Navigate to `/open-shop` -> verify applicant `email` and `phone` fields carry `data-clarity-mask="true"`.
3. Open `/privacy` and `/privacy.html` -> confirm Microsoft Clarity is disclosed in both Vietnamese and English alongside unmodified Google API `Limited Use` text.
4. Confirm serverless function file count in `api/` (excluding `_lib`) is `<= 12`.
