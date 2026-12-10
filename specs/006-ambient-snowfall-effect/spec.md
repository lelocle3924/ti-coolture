# Feature Specification: Seasonal Ambient Snowfall Effect

**Feature Branch**: `006-ambient-snowfall-effect`

**Created**: 2026-12-08

**Status**: Approved & Implemented

**Input**: User description: "Tích hợp hiệu ứng tuyết rơi kiểu Antigravity (Teal sương sóng `#39d6cf`, đọng mép dưới màn hình, hạt độ sâu + tinh thể, mật độ vừa 65, tắt vân góc, bỏ nút bật/tắt, khóa cứng tự động bật từ 01/11 đến 15/01 hàng năm)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Seasonal Adaptive Snowfall & Bottom-Edge Accumulation (Priority: P1)

During the annual winter window (November 1 through January 15), visitors browsing any public page on Tí Coolture see subtle falling snowflakes (small crisp particles mixed with delicate 6-point crystal flakes) that automatically adapt their color to remain clearly readable across both dark violet sections and white paper catalog grids, gently accumulating into a soft, organic, wavy snow drift along the bottom edge of the viewport without obstructing any interaction.

**Why this priority**: Core seasonal visual experience finalized from the `/lab/snow` design exploration.

**Independent Test**: Open Homepage (violet/dark + light sections) and `/products` (violet banner + white paper product grid) within Nov 1 – Jan 15; verify crisp white+teal flakes over dark/violet surfaces, crisp teal flakes over white paper, soft wavy accumulation capped cleanly at the bottom edge, and 100% clickable underlying elements.

**Acceptance Scenarios**:

1. **Given** the current date is between November 1 and January 15 (inclusive) and the visitor has normal motion preferences, **When** they visit any public page, **Then** snowfall runs automatically with balanced density and crisp dot + 6-point crystal flakes.
2. **Given** a page contains both dark violet and white paper regions, **When** snowflakes drift across the boundary between dark and light backgrounds, **Then** each flake adapts its color smoothly (white + teal on dark, teal shades on white) and the bottom-edge snowbank adapts to the surface tone at the viewport bottom.
3. **Given** the snowfall is active, **When** the visitor clicks links, product cards, filters, or navigation controls, **Then** every interactive element responds normally with zero blocking.

---

### User Story 2 - Automatic Annual Schedule Lock (Priority: P2)

The seasonal snowfall requires zero manual maintenance or user chrome: it activates automatically on November 1 and deactivates automatically after January 15 every year, with no visitor-facing toggle button cluttering the UI.

**Why this priority**: Keeps the interface clean (no extra floating button) while guaranteeing the winter atmosphere runs on schedule every year without developer intervention.

**Independent Test**: Evaluate the seasonal date rule on boundary dates (Oct 31 → inactive, Nov 1 → active, Dec 8 → active, Dec 31 → active, Jan 1 → active, Jan 15 → active, Jan 16 → inactive) and verify zero toggle controls are rendered.

**Acceptance Scenarios**:

1. **Given** a date between Nov 1 and Jan 15 inclusive, **When** a visitor opens a public page, **Then** snowfall is active and no toggle button is shown.
2. **Given** a date between Jan 16 and Oct 31 inclusive, **When** a visitor opens a public page, **Then** no snowfall visual layer is mounted.

---

### User Story 3 - Accessibility, Workspace Exclusion & Resource Efficiency (Priority: P3)

Visitors with reduced-motion preferences see zero snowfall animation, shop/admin workspaces remain distraction-free, and inactive tabs pause rendering to conserve device battery.

**Why this priority**: Preserves accessibility compliance, workspace productivity, and smooth browsing performance.

**Independent Test**: Enable OS "Reduce motion" and verify no snowfall runs; visit `/portal` and verify no snowfall runs; resize the viewport and verify zero horizontal overflow.

**Acceptance Scenarios**:

1. **Given** the visitor's device has "Reduce motion" enabled, **When** they visit during the winter season, **Then** the snowfall does not render or animate.
2. **Given** a shop owner or administrator opens `/portal`, `/shop-dashboard`, `/user-profile`, or `/auth-gateway`, **When** the workspace loads, **Then** the snowfall does not appear.
3. **Given** the browser tab becomes inactive, **When** the visitor switches tabs, **Then** animation work pauses and resumes cleanly on return.

---

### Edge Cases

- Long page stay (15+ minutes): The accumulated bottom-edge drift stays capped at a subtle maximum height (~13px) with gentle peak equilibrium so it stays wavy and never covers content.
- Mixed-surface scrolling (e.g., `/products` white grid scrolling over purple RevealFooter): Flakes and bottom snowbank automatically detect the underlying surface tone so contrast stays legible across every transition.
- Fullscreen modals, search overlay, and image lightboxes: The snowfall layer sits beneath navigation overlays and fullscreen modals so it never obscures dialogs or lightboxes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST render subtle falling snowflakes mixing small crisp particles and delicate 6-point crystal shapes at balanced density with gentle horizontal sway and depth-proportional fall speed.
- **FR-002**: System MUST accumulate fallen snowflakes into a smooth, organic, wavy snow layer along the bottom edge of the viewport, capped at a subtle maximum thickness and tapered softly at left and right edges, with corner frost filigree disabled.
- **FR-003**: System MUST display the snowfall across all public-facing pages and exclude internal workspaces (`/portal`, `/shop-dashboard`, `/user-profile`, `/auth-gateway`, `/lab`).
- **FR-004**: System MUST adapt snowflake and snowbank colors per surface tone using only Tí Coolture brand tokens (frosty white + teal on dark/violet surfaces; teal + deep teal with defined ridge on white paper surfaces).
- **FR-005**: System MUST hard-lock activation strictly to the annual seasonal window from November 1 (01/11) through January 15 (15/01) inclusive, with no visitor toggle control rendered.
- **FR-006**: System MUST never intercept pointer, touch, scroll, or keyboard interactions with underlying page elements.
- **FR-007**: System MUST automatically disable the snowfall when the visitor's device prefers reduced motion, and pause rendering when the browser tab is hidden.
- **FR-008**: System MUST never overlap fullscreen modals, search overlays, or image lightboxes.
- **FR-009**: System MUST NOT introduce any new public links to `/about`, MUST NOT add any backend serverless endpoints, and MUST enforce the ubiquitous "shop" domain terminology across all UI strings and code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: During Nov 1 – Jan 15, visitors see smooth snowfall within 1 second of page load with zero layout shift (CLS unchanged) and zero toggle UI clutter.
- **SC-002**: 100% of underlying interactive elements remain clickable and responsive on both desktop and mobile viewports.
- **SC-003**: Outside Nov 1 – Jan 15 (Jan 16 – Oct 31), 0 snowfall visuals are rendered.
- **SC-004**: Page browsing maintains zero console errors, zero failed network requests, and smooth scrolling across dark and white surfaces.
- **SC-005**: Visitors with system reduced-motion enabled see zero snowfall motion.

## Assumptions

- Seasonal date evaluation uses the visitor's local calendar date (`Nov 1 – Jan 15` inclusive every year).
- No database changes, no backend API endpoints, and no user storage are required.
- All public views already expose surface tone metadata (`light` vs `dark`) enabling accurate adaptive contrast across mixed-background pages.
