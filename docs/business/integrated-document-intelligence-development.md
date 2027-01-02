# Integrated document intelligence — development

Prerequisite: PR 117's live document-security-smoke succeeded on Jan 2, 2027, using synthetic files. This new capability connects actual private Neon storage to the Render workflow and Claude, but only for two exact server-owned fictional PDFs. It does not import or alter existing HOA records, permit real uploads, publish reports, or change production. A successful fictional draft is not legal advice or evidence of production readiness.

## Development deployment (explicit operator action only)

1. Merge this PR into chatgpt/communityportal-support-dev. Do not merge into main.
2. In the **existing Docker workflow** with slug communityportal-dev, manually deploy the latest commit once. The previous document-security-smoke remains registered. Confirm new task document-review-fixture is registered. Do not start a manual task run: the portal starts it after checking private storage.
3. In Render account settings, create a scoped API key with Workflows Read and Run workflow tasks Run permissions, restricted to the intended workspace/resource if available. Never paste credentials into GitHub, chat, workflow task input, or client-side code.
4. In the existing **development web service** (not the Docker workflow), add PORTAL_SUPPORT_RENDER_WORKFLOW_KEY as the secret value, and PORTAL_SUPPORT_DOCUMENT_PIPELINE=yes. Reuse the existing ANTHROPIC_API_KEY and private storage credentials. Keep PORTAL_SUPPORT_GENERATION_ENABLED=no and all existing dev-only gates. Use Save and deploy once after both entries are present. No new DB schema or Neon credentials are required.
5. Sign into the development portal as the configured test administrator. Open Secure document workspace > Run integrated document intelligence, or Integrated document intelligence from the session page.
6. Start Single CC&R assessment once; refresh the status page after it finishes. Then start Multiple CC&R comparison once. Do not rerun the older test. Each mode has one Render run and at most one Claude request; each may incur charges. No automatic retry, each mode is limited to once per service process, and the database is capped at 8 persisted integration fixture versions. If a session expires, sign in to inspect status; do not rerun.
7. Verify source quotes, distinct single/comparison drafts, risk of inaction, and that no publication happened. Failure statuses identify the affected stage without displaying credentials or raw provider errors.

## Data boundaries
The dedicated synthetic test tenant and existing restricted document runtime role are reused. Each fixture is stored under a new immutable version; the server reads the bytes back and checks exact hashes. Only allowlisted fictional bytes are sent as Render task arguments because Render may retain inputs and results. A scan result is accepted only with exact matching hashes and extracted text. Each stored version is re-read by the existing scanner orchestrator before clean status. Claude gets only validated source lines, never object-storage URLs or credentials. Both modes reject invented or cross-document quotes. Results are unpublished and in-memory. Existing documents and selection records are not modified.

Real source intake needs a separately authorized transfer mechanism that does not put private PDF bytes, contents or signed URLs in retained workflow input/output; OCR for real scans, persistent review jobs, source/version selection, publication and the owner-facing report views remain to be enabled and verified. This PR is not that production activation.
