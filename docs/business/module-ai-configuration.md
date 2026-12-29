# Administrator module and AI configuration preview

CommunityPortal retains the existing name, existing data and Evergreen default. This branch adds Executive navy & teal (#102638 / #48C9BA), Modern navy & sky blue (#102437 / #38BDF8) and Indigo & warm gold, alongside existing Evergreen, Coastal blue, Modern slate and Warm sunrise.

## Test with an isolated browser profile and synthetic data

- Full administrator: open **Admin branding** and try each theme on login and resident screens (save, refresh, reset).
- Open **Admin modules & AI**. Core cannot be disabled. Unity controls Documents, Comparison, Proposed, Risks pages; Connect controls comments; Vote controls resident voting page and topbar quick action; Insights controls the dashboard. Existing modules default on to preserve current navigation. AI defaults off because it is not connected to live providers. Existing overview aggregates and administrator roster/document/backup controls remain available. Turn each module off, refresh, then re-enable. This does not remove existing records or grant permissions.
- Test full admin versus operations admin, read-only admin and resident. Existing client role restrictions are UI-only; not a security boundary.
- Choose Managed, HOA API account (BYOK), or Hybrid. Enable a task, choose provider/model ID/payer and optionally add a different independent reviewer; set a draft monthly budget. Four built-in providers appear: OpenAI, Claude, Gemini and Grok. Save, refresh, change billing modes, reset and verify validation rejects duplicate providers and invalid model IDs. No API key input is present: never paste secrets. Consumer AI subscriptions are not API billing arrangements. Copy the saved AI JSON for operator review if needed. Draft mode is represented by the payer on each task route.
- Verify desktop, iPhone/iPad and Android screens with no horizontal overflow. This is a local demo. Existing authentication and shared-data behavior are unchanged.

## Trusted production integration — not active

The `cp_module_ai_preview_v1` storage key is non-authoritative and browser-local. It never calls a server, commits credentials, or changes database records. AI module selection only plans configuration. Future modules (finance, ARC/ACC, maintenance etc.) are not represented as installed.

`server/config/module-policy.cjs` provides a server-only service accepting trusted identity authorization, entitlement lookup and tenant repository injection. Before enabling production functionality, wire real server authentication, approved tenant role policies, licensed entitlements and versioned tenant-scoped storage (including audit, rollback, RLS tests and safe migrations). Never use client flags, requested tenant IDs or preview data as proof of authority. Explicitly map actual endpoint actions to MODULE_ACTIONS and enforce the module checks server-side. Connect the existing AI service by injecting `authorize: moduleService.authorizeAction` along with real quota reservation, vault, tenant policy and report repository dependencies. `ai.run` then denies disabled or unentitled AI even if basic role authorization passed. Unknown actions remain subject to the base authorizer; map every module-specific route in the production integration. Provider/model/billing validation remains in the existing tenant AI service; no provider SDK, prices, API credentials, model assumptions, migrations or live requests are added here. Use approved model IDs and test live synthetic calls only after separate authorization. Add a production UI for securely provisioning managed/provider credentials and a real spending ledger as a follow-up.

## Verify

```sh
node --check app.js
node --test scripts/branding.test.cjs scripts/feature-settings.test.cjs
node --test server/ai/orchestrator.test.cjs server/ai/tenant-service.test.cjs server/data/postgres.test.cjs
npm ci
npm run build
npm run lint
```

The first two commands passed locally against the modified standalone and source definitions; the server module-policy tests use isolated mocked trusted services. Full app build, lint, browser/device testing, integration, and security acceptance remain required before merge/deploy. No production credentials, resident data, charges or schema changes.
