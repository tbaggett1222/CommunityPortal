# Pre-release local readiness review

Scope: candidate public frontend sanitization and AI Support wiring, existing AI/OCR/data/diagnostics tests, synthetic local throughput and error handling. No production requests, paid AI calls, live tenant data, database writes, credential use or changes to Falling Waters.

## Public frontend cleanup

The tested local preparation utility removes the six embedded legacy sample comment identifiers (containing resident/lot/date fields) and four fixed historical lot-number substitutions from both source and browser runtime. Keep the empty seeds, generic bootstrap aliases and schemas; make example labels generic. The local algorithm still accepts imported lot labels and existing saved records are not explicitly deleted. **Existing communities with non-numeric or historically renumbered lots must verify roster counts, eligibility and mapping against an authorized backup before adopting this generic build.** The frontend files themselves are not part of this PR; automated review blocked publishing the full bundles. This cleanup does not remove previously stored browser data, old Git commits or forks. Earlier history may contain sensitive values; coordinate a separate history/privacy review with repository collaborators. Rotate any exposed credentials.

Prepare the previously tested support panel wiring under Administration Center and the default-off local Support module. This is guidance only, not live AI. No platform-operator impersonation or permissions changes.

## Executed checks

- 102 Node tests passed locally across frontend static logic and component output, branding, database administration, AI catalog/configuration, document review, publication, provider wrappers, tenant module policy, stored-document OCR adapters, database placement/PostgreSQL access and development initialization/diagnostics. Provider and database calls were simulated where applicable.
- Syntax check of standalone browser JavaScript passed.
- Local load benchmark (one run, loopback; no browser rendering or external services):
  - 100 asset/index requests, concurrency 20, zero errors, p95 891 ms.
  - 1,000 healthy mock diagnostic requests, concurrency 50, zero errors, p95 255 ms.
  - 200 unavailable-readiness requests, concurrency 25, all expected 503 responses, p95 29 ms.
  - 100 unavailable/private-route probes, concurrency 20, all expected 404 responses, p95 9 ms.
  - Ten 330-page synthetic batch-review workflows, concurrency 3, zero errors, p95 103 ms; simulated AI output only.
- Existing browser smoke suites were attempted; Chromium executable is missing in the local environment. Mobile/device and interactive UI/browser checks are therefore not verified. No claims about real browser performance or throughput, production concurrent users, live PostgreSQL or AI service capacity.
- Earlier real OCR smoke test recovered text from three synthetic two-page PDFs. Current test suite uses synthetic data and simulated OCR/AI calls; production 100 MiB/1,000-page limits are not capacity verified.

Reproduce in a private local working tree after merging the support foundation. First save a protected backup and review the roster mapping implications. The utility defaults to a nonmutating check; apply only after local approval. Install local staging dependencies in an isolated environment, then run from repository root:
```sh
node scripts/prepare-public-frontend-cleanup.cjs --check
# After review and backup: local edits only, no git push.
node scripts/prepare-public-frontend-cleanup.cjs --apply
node --test scripts/*.test.cjs scripts/*.check.cjs server/ai/*.test.cjs server/data/*.test.cjs server/staging/*.test.cjs
node scripts/readiness-load.cjs
node scripts/mobile-smoke.cjs
node scripts/database-admin-smoke.cjs
```
The benchmark binds only to loopback and uses fabricated documents and mocked readiness. Browser scripts require installed Playwright Chromium and block external requests. The benchmark does not measure GitHub Pages, Neon, Render or Grok.

## Release gates in recommended priority

1. **Privacy and authentication:** review prior history and current browser storage for real personal data/credentials; remove sensitive seeds from all public distribution, rotate exposed passwords, replace browser-only authentication and the legacy unauthenticated JSON service with server-enforced identity, tenant isolation, RBAC and secure sessions. No production private records or real voting until this is verified. Preserve an encrypted, restricted backup before touching existing records or mappings.
2. **Backend:** finish isolated Neon development setup and secure HTTPS runtime; validate migration, restricted roles, tenant boundaries, connection pooling, backup/restore and fail-closed behavior on real development infrastructure. Use private object storage and a sandboxed OCR worker rather than local browser JSON for customer documents.
3. **AI:** connect and verify approved API models, consent, model context, cost limits and real source-citation accuracy. Complete durable queue, job timeouts, retries, cancellation and batched evidence-review approval before publication. Validate against actual authorized governing documents; no migration of benchmark conclusions.
4. **Support:** deploy a read-only authenticated support endpoint with rate limits, structured request approval, audit logs and provider spending controls. Provide architecture documentation to approved support providers; keep platform operator access distinct.
5. **Release engineering:** install browser testing in CI, run desktop/tablet/iPhone-sized interactive flows, accessibility, navigation, backup/restore with synthetic fixtures, real role isolation, fault injection and staging-only load tests at approved capacity targets. Add an automatic CI gate on these unit tests and public seed tests; monitor error rate, latency, queue age and AI expenditure.
6. **Commercialization:** tenant-specific onboarding, branding and feature entitlement enforcement, subscription billing, support escalation and verified export/offboarding. Retain source code ownership and provider portability.

## Key limitation
This is a development readiness review, not a complete production load, penetration, legal or disaster-recovery validation. A full test requires a provisioned staging backend, test accounts, private test document storage, controlled test AI budget and browsers. Do not deploy the legacy JSON sync server for private data; its CORS configuration is not a substitute for authentication.
