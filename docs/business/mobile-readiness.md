# Mobile readiness release gate

Existing portal source includes a viewport declaration, a responsive navigation drawer (920px), responsive grids and some scrollable document comparison tables. The Pages deployment uses the checked-in standalone app.js runtime; index.html now explicitly loads public/mobile-readiness.css (copied with Vite public assets), so mobile safety styles also reach that runtime.

Added mobile-only layout safeguards: border-box sizing, 16px mobile form text, 44px minimum button/select height, constrained media and scroll regions, narrow-grid wrapping, reduced login padding and dynamic viewport-height fallback, reduced-motion preference.

## Acceptance matrix — required before publication

- iPhone Safari: 320, 375, 390, 430 CSS px; portrait/landscape, keyboard visible, enlarged text.
- iPad Safari: portrait 768/820/834, landscape 1024/1180/1194; split view, keyboard and touch.
- Android Chrome: 360/412, portrait/landscape.
- Desktop Chrome, Edge, Safari, Firefox: 1280/1440+; no desktop regressions.
- Every role: primary homeowner, comment-only, HOA admin, platform super admin (future).
- Navigation opens/closes, keyboard focus and screen reader names work. No page-wide horizontal scroll. Wide comparison tables remain horizontally scrollable and readable; test long document titles and text zoom.
- Sign-in, document reading/downloads, comments, voting via authorized synthetic staging accounts and administrator workflows; no accidental vote on touch. Check keyboard/focus, device rotation, safe areas and low-bandwidth startup.
- No real homeowner data, credentials or votes in tests. Test in a staging build and record screenshots/results. Device/browser compatibility is not established by CSS alone.

## Status

Source and runtime entry point reviewed; mobile CSS changes staged only. Local browser launch was attempted; executable availability blocked the initial automated viewport test. Run the optional smoke test (scripts/mobile-smoke.cjs) with Playwright available and a locally installed Chromium browser. WebKit/physical-device and authenticated regression tests remain release gates; do not claim production mobile certification until completed.
