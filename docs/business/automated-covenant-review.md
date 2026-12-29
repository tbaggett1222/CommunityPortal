# Automated covenant review and Falling Waters regression
This branch prepares independent AI document analysis, not migration of the legacy answers. The operator's published reference portal and repository supply a separate offline checklist `scripts/benchmarks/falling-waters.json`. It is never imported into the AI workflow or prompts. With the original 2008, 2014 and 2021 PDFs already uploaded to the HOA portal, plan to obtain them through an authenticated tenant-scoped source loader once the backend is connected. Neither repository contains those PDFs. Actual provider analysis and benchmark comparison have not been performed.

## Local operator evaluation (no browser credentials)
Install Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`), and Tesseract with English language data if OCR is needed. Run in a private controlled directory outside GitHub; do not commit source documents, keys, reports or benchmark results. Prepare a manifest referencing private local files:
```json
{"documents":[{"id":"d2008","title":"2008 declaration","file":"2008.pdf"},{"id":"d2014","title":"2014 declaration","file":"2014.pdf"},{"id":"d2021","title":"2021 declaration","file":"2021.pdf"}]}
```
```sh
node server/ai/extract-covenants.cjs manifest.json sources.json --ocr
node server/ai/run-covenant-review.cjs sources.json draft.json
```
The first command extracts per-page text, optionally OCRs pages with very little extracted text, preserves page references and hashes the original PDFs. Inspect OCR and text before approval. This is a conservative screen, not OCR accuracy validation; a partial but nonempty extraction may still require correction. Blank or sparse pages are marked incomplete, including possible blank covers; an operator must verify the source rather than omit pages. The second command is a dry run that lists tasks and providers without network access.

After confirming source permissions, provider data-handling arrangements, API account access and costs, set API credentials and model IDs in a secure server environment (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL` for the default). Never paste or store keys in the portal, repo or logs. The local CLI defaults to Claude and Gemini for each task, or use `PORTAL_COVENANT_ASSIGNMENTS` JSON for all five tasks. For three documents, the default plan calls each provider seven times (14 total maximum). This local operator run is not tenant quota-controlled; do not use it as a public API.
```sh
node server/ai/run-covenant-review.cjs sources.json draft.json --send-to-providers
node scripts/compare-covenant-benchmark.cjs draft.json benchmark-result.json
```
The comparator checks 22 expected coverage items and patterns from the original code, but does NOT validate semantic agreement or legal conclusions. Review every candidate, difference and uncertainty against recorded source pages. No old findings are inserted into the output. No live call is made by repository merge or tests.

## Product integration
- Existing tenant AI service handles task routing, selected payer, disclosure, budget reservations and usage. New `createTenantCovenantWorkflow` additionally checks full admin authorization for AI configuration/run and Unity write, loads the trusted tenant source bundle, preflights the configured tasks and pins the settings version. Do not use client-supplied source metadata, actor or tenant assertions.
- Individual extraction per document, then comparison, conflicts, potential missing provisions and risk review of the complete corpus, with stable topic IDs, page citations and explicit severity. The common profile is independent of any HOA; it covers original benchmark subject matter without knowing expected results. Provider outputs are independent and evidence quotes are checked against supplied extraction; exact quotes are not proof of legally correct interpretation.
- A single private draft contains task stages referenced by document, compare and risk views. The trusted persistence and publication UI/API are not wired here. Before deploying connect secure tenant authentication, actual uploaded-file storage, page-aware extraction in a sandboxed/rate-limited job worker, validated admin roles, entitlements, vault, provider policy, atomic quota and per-task approved disclosure, audit, immutable versioned reports and admin approval. Ensure draft access is segregated from published resident views. Never auto-publish. Incomplete stages or unreviewed comparisons are not final findings.
- Current browser previews are explicitly labeled preliminary; no raw PDF-as-text extraction on new uploads; existing keyword data is not deleted or represented as the automated legal analysis. No database/table changes. Both site entry points are changed separately; full UI build and parity remain pending.
- Whole-corpus limit: 300,000 characters/1,000 pages from existing service, max 10 docs. Larger corpora and partially extracted pages stop rather than silently truncate; robust section-aware batching/cross-batch synthesis is a future task. OCR is heuristic, not verification. Multi-provider stage results are not proof of agreement. Review all gaps and legal implications with counsel.
- Run the benchmark against the private uploaded documents after the backend is ready; use the original URL only for reference. No automatic legal advice or claims of actual losses, enforceability, or adoption validity.

## Verification
```sh
node --check app.js
node --test server/ai/*.test.cjs
```
22 server tests passed locally with mocked providers and extraction paths, including evidence, topic coverage, benchmark separation, missing/blank sources, authorization and incomplete-stage handling. Full build, real PDF/OCR quality assessment, live API access, actual document comparison, persistence and browser testing remain outstanding.
