# Integrated ACC dashboard (development preview)

The existing Architectural Review navigation remains intact. The dashboard uses
light cards, clickable metrics, a current-stage lifecycle, compliance watch,
pending review and inspection requests, recent activity, and access to the
existing printable ACC status report.

## Review procedure

1. In an authorized development administration session, open Architectural
   Review > ACC Dashboard. With no demo projects, counts are zero.
2. Use **Load sample projects** in the existing Sample ACC projects section.
   All records are synthetic; never enter actual owners or builders.
3. Select a KPI or lifecycle stage. Open a matching project to see its native
   record and workflow. Use the ACC Dashboard tab to return.
4. Review outstanding site requirements, including driveway and landscaping.
   A physical completion or occupancy date is distinct from final ACC clearance.
   Due dates use each project's configured occupancy-based period; missing
   dates are not invented. Counts may overlap by design.
5. Select **View / print report**, then **Print synthetic report**. The browser
   print dialog supports printing or Save as PDF.

The dashboard is a read-only projection of the current browser's synthetic
workflow. It is not a shared database or calendar. Actual appointment and
application review deadline dates are not recorded by this preview. It does not
enable secure authentication, real uploads, approvals, or any additional role
permissions. It only appears with the native authorized sample controls and
falls back to the original interface if the expected data or markup differs.

## Tests

Run `node --test scripts/acc-dashboard.test.cjs`. For optional browser
integration testing in a checkout with Playwright and Chromium available, run
`node scripts/acc-dashboard-smoke.cjs` (set CHROMIUM_PATH when necessary).
The smoke test uses local synthetic fixtures, blocks all external requests,
checks desktop/mobile navigation and metrics, and verifies the resident
does not receive the synthetic dashboard.
