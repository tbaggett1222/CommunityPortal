# Community Home and module navigation

Community Home is the primary page after login in the existing browser portal. The original operational overview and Administration Center remain separate pages.

- Existing destinations appear according to current module settings and existing role checks.
- Planned modules are marked as unavailable and only shown to administrators. They do not provide access to unfinished features.
- Governance & CC&Rs continues to link to the existing document, comparison, risk, voting and related screens when enabled.
- Records Management currently links to covenant upload tools for authorized administrators. General private document upload, classification and retrieval are not yet connected.
- Finance, architectural review and maintenance are future modules. The intended architecture uses a common private repository within each HOA's authorized data boundary; this frontend change does not implement that repository.
- The Administration Center retains its existing settings and access rules.

The current browser portal is not the secure development backend. This change adds navigation, not server authentication, tenant authorization, database wiring or document publication. Do not migrate HOA records or enable live AI on the basis of this UI change.

## Validation
Run `node scripts/sync-management-home.cjs --check` and `node --test scripts/management-home.test.cjs scripts/feature-settings.test.cjs scripts/branding.test.cjs`.
For a desktop/mobile smoke test, run `node scripts/management-home-smoke.cjs` with a working Playwright Chromium installation. Verify a resident cannot access administrative tiles and that existing administration navigation remains available to an administrator. No external services or real data are required by the smoke fixture.

## Selectable views

Choose **View** in the signed-in toolbar to switch between Executive Dashboard (existing portal counts, flat sidebar), Horizontal Navigation (desktop top navigation, responsive mobile menu), and Integrated Workspace (grouped sidebar, compact module cards). Community Home and authorized destination pages remain the same. Planned modules are not active. Full administrators can set the administrator and resident defaults and enable/disable personal overrides under **Administration Center → Branding → Layout & Appearance**. Defaults: Integrated Workspace for administrators, Horizontal Navigation for residents, personal overrides enabled. Select Community default to clear your preference.

All settings in the current browser preview are local to the browser; personal preferences are separated by local identity and role. The legacy frontend does not yet support server-verified per-HOA layouts, cross-device preferences or trusted administrator policy. These are production integration requirements, not claims of live functionality. Layout never authorizes a route, changes data, enables a module or calls AI. Executive metrics are existing portal counts, not a direct secure database read; the shared-sync status remains visible.

Run `node --test scripts/management-home.test.cjs scripts/selectable-layouts.test.cjs scripts/feature-settings.test.cjs scripts/branding.test.cjs` and `node scripts/sync-management-home.cjs --check`. Use `node scripts/selectable-layouts-smoke.cjs` with a working Playwright Chromium installation for desktop/mobile switching, persistence and admin-default validation. The smoke test uses synthetic local data and blocks external requests.

### Compact Module Launcher

This fourth selectable view has uniform module tiles and a streamlined top navigation on desktop (mobile menu on smaller screens). Selecting an enabled tile opens its module menu with existing permitted destinations; select **All modules** to return. Planned features remain non-interactive and are visible only to administrators. The community and user layout defaults, permissions, and browser-local persistence are unchanged. Full administrators may set this view as a default via Branding → Layout & Appearance.
