# AI Administration Support

## What is included in this change

Six built-in support guides and a tested, responsive UI template are included: database & backup, documents & OCR, CC&R analysis, provider configuration, community administration and security & escalation. The guides are static, selectable, read-only and make no network or provider requests. The template labels local guidance as non-AI and does not accept free-text questions, credentials or logs.

**Frontend integration is not included in this PR.** The existing checked-in frontend source and browser bundle contain potentially sensitive resident/lot records; do not re-upload those files or activate new frontend wiring until the platform owner has reviewed and sanitized the embedded data. The template is intentionally not mounted. The sync script only updates existing explicit support-component markers and fails if they are absent. No live UI change is claimed.

After sanitization, wire a full-admin-only AI Support tab to this template, add the default-off support module to Modules & AI, and add the Administration support task with Grok as recommended starting provider. Reuse the existing provider/model catalog and hybrid payer selection. Catalog choices remain draft candidates until approved and tested server-side. Browser visibility and local preferences are not security boundaries.

## Server foundation (not deployed)

`createTenantAiService.run` accepts a support request of exactly `{task:'administration_support',topic:'database'}` or another known topic. It constructs the request from the server-owned support catalog, not from browser-supplied instructions, questions, logs, tenant data or source passages. The existing AI service resolves approved model/payer credentials, checks source disclosure and budget, reserves usage and stores the report in the tenant repository. The result is only advisory and requires human review. No provider receives actual HOA data from this support task.

Compose the trusted authorization dependency with `createTenantModuleService.authorizeAction`. The application must verify real full-administrator membership for support.read and support.run; support must be entitled and enabled, and support.run additionally needs enabled and entitled AI plus the existing ai.run permission. Old module configurations lacking support normalize to off. The backend must not trust a browser identity, local module settings, or role strings.

The existing tenant report and usage interfaces provide audit hooks when connected. No new tables, migration, routes, account connections or live diagnostic tools are introduced.

## Platform owner versus HOA administrator

The proposed panel is deliberately HOA-administrator guidance only. A distinct platform-operator identity, platform-level entitlement, scoped permissions, audit log and approved integrations are prerequisites to a separate platform-support console for GitHub, infrastructure and multi-HOA operations. Do not use an HOA-admin flag for platform owner access. No raw logs, PII, secrets or cross-tenant data should be sent to an AI provider. Any proposed mutation or code change must pass a separate operator approval workflow; this assistant cannot perform it.

## Next steps

1. Review and sanitize embedded resident/lot information before frontend integration. Complete secure backend and authentic tenant/role resolution, then connect trusted module settings, budget and audit services.
2. Mount an authenticated advisory-only support endpoint with rate limits, CSRF protections and verified server-side topic selection. Test approved provider credentials and model availability; avoid live requests until the tenant approves cost and provider disclosure.
3. Connect the UI to the advisory endpoint with explicit request approval and user-visible status; test isolation and access denial. Later, add sanitized diagnostics with separate permissions. No operational telemetry is currently connected.
4. Establish a separate platform operator console before any infrastructure, GitHub or tenant-wide support capabilities.

## Testing

`node --test scripts/admin-support.test.cjs scripts/feature-settings.test.cjs scripts/database-admin.test.cjs server/ai/*.test.cjs`

The UI template test exercises the component output with a simulated React rendering context, disabled/enabled states and catalog equality. Frontend route wiring was tested locally but is not included in this PR. Server tests use a simulated provider response. No real Grok request or portal deployment is part of this change.
