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
