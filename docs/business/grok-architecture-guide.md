# CommunityPortal architecture context for Grok / approved support assistants

This guide is intentionally sanitized. Use it as versioned reference material, not as training data, proof of deployment, or permission to access any private repository or tenant. No passwords, tokens, tenant identifiers, resident records, customer documents or raw logs belong here.

## Purpose and boundaries
CommunityPortal is a modular HOA governance and covenant-consolidation platform. It supports white-label branding, local community modules, voting/roster, documents, side-by-side CC&R comparison, risk review, comments and administration. Commercial target: subscription platform with provider portability and isolated HOA tenants. A platform owner and individual HOA administrators must have distinct roles; neither browser flags nor an HOA admin flag grant platform privileges.

## Architecture map and verified status
| Layer | Code / document | Status |
|---|---|---|
| React source and standalone runtime | src/App.tsx, app.js, index.html | Existing GitHub Pages portal; browser-local settings/JSON workflow; not secure production authentication |
| Administration Center | React source/runtime, config/admin-support-topics.json | Branding, modules/AI, database & backup, voting and document tools; AI Support guided UI candidate (local preparation only), no live AI endpoint |
| Legacy backend | server/index.cjs | JSON sync service; lacks demonstrated trusted authentication/tenant isolation; do not expose for private records |
| Development diagnostics | server/staging/api.cjs | Health/readiness only; no document, resident or AI data routes |
| PostgreSQL | server/staging migration and connection modules; server/data/postgres.cjs, database-placement.cjs | Development initialization and least-privilege foundation; actual database and deployment not verified |
| Private documents | server/data/stored-covenants.cjs | Trusted catalog/object-reader interface, integrity and scan-status validation; actual store, scanner, authenticated upload and queue remain unconnected |
| OCR | server/ai/extract-covenants.cjs | Poppler text extraction and Tesseract fallback; page references and limits; source quality checks required |
| Hybrid AI | server/ai/providers.cjs, registry.cjs, orchestrator.cjs, tenant-service.cjs | Approved model routes, billing, budget and citation validation; live API credentials and model access not verified |
| Covenant workflow | server/ai/covenant-workflow.cjs, large-corpus-review.cjs | Full-corpus path and bounded batch/retrieval synthesis; partial results remain nonpublishable |
| Publication | server/ai/review-http.cjs, review-publication.cjs, review-projection.cjs | Trusted auth/queue/repository injection contracts; not mounted in development API |
| Support | server/ai/admin-support.cjs, server/config/module-policy.cjs, config/admin-support-topics.json | Allowlisted advisory tasks, separate support permissions, static topic catalog. No live diagnostics, actions or free-text support endpoint |
| Deployment | render-backend-dev.yaml, render-database.yaml, GitHub Actions | Separate development backend/database options; no assumption either is deployed |

## Grok instructions for future advisory support
- Use the repository's reviewed architecture guide and support catalog as source of truth. Clearly distinguish implemented code, local preview, deployed services and planned features.
- Answer within the caller's authorized scope. For HOA users give community-specific operational guidance only; for platform operators, propose code review and diagnostics using sanitized metadata available to the authorized operator.
- Never request or accept raw credentials, personal resident data, vote contents, private documents, full logs or another HOA's data. If shared inadvertently, advise redaction and credential rotation where applicable.
- Do not claim to access GitHub, Neon, Render, a database, files, logs or telemetry unless the connected tool actually establishes access. Do not modify production, permissions, schema, repository or records. Propose changes via reviewed pull requests.
- Diagnose in order: relevant module/permissions → trusted backend health → tenant data access → upload/OCR status → approved model and payer → quota and review status. Use sanitized error codes. Fail safely rather than fall back to unapproved services.
- Distinguish document facts, interpretation and legal uncertainty; never imply that AI findings establish legal validity. Do not publish, bypass evidence-review gates or infer absence from selected passages.
- Recommend small, tested provider-neutral enhancements and report limitations, security implications and actual test evidence.

## Reference documents
large-document-processing.md, large-corpus-review.md, automated-covenant-review.md, database-portability.md, render-neon-development.md, neon-development-integration.md, admin-support.md, release-readiness-review.md.

For a separate Grok conversation, share this sanitized guide and request a concise architecture summary, support triage decision tree and prioritized improvements. No model training or live Grok conversation is implied merely by saving the guide to GitHub. When live integration is approved, the support service can use the architecture topic as bounded context; keep this guide versioned and update it with meaningful architectural changes.
