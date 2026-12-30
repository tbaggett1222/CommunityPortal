# Large-document processing and automated covenant intelligence

## This increment

The worker-side `createStoredCovenantLoader` in `server/data/stored-covenants.cjs` is a provider-neutral bridge from a private versioned document catalog and object store into the existing `createTenantCovenantWorkflow`. Instantiate it only inside a trusted worker, not the browser. Use the existing AI task assignments, source-sharing approval, spend controls and draft review. No automatic publication.

The loader:
- Checks trusted actor/tenant authorization before listing or downloading documents; rejects cross-tenant records, non-PDF files, unscanned files and invalid identifiers.
- Derives object keys as `tenants/{tenantId}/documents/{documentId}/{versionId}.pdf`. Never accepts browser-supplied storage URLs or filesystem paths.
- Streams one immutable version into a private temporary file and checks byte length, SHA-256 and PDF header against trusted catalog metadata.
- Runs Poppler page extraction with Tesseract English OCR fallback for pages with fewer than 20 extracted characters. Missing text blocks AI review. Original page number and extraction method are retained; OCR is not proof of accuracy.
- Deletes temporary PDFs and rendered page images, including on failure.

Provisional limits: up to 100 MiB and 1,000 pages per PDF, 2–10 documents and 300 MiB of PDF bytes per review, 10 million extracted characters per review (also per-document extraction limit). These are defensive bounds, not load-tested service capacity. OCR is sequential, with bounded raster dimensions and per-command timeout. Mixed scanned/text pages can evade the fallback; OCR quality, tables, blank pages and handwritten annotations require human checks.

## Wiring contract (not yet deployed)

```js
const loadBundle = createStoredCovenantLoader({
  authorize, // real server session, membership, roles, entitlement
  listSelectedDocuments, // current trusted, immutable catalog rows
  openObject // private Readable stream for exact key, honors AbortSignal
})
const review = createTenantCovenantWorkflow({
  authorize, loadBundle, tenantAiService, saveDraft
})
```

Catalog rows: tenantId, id, versionId, title, mediaType, sizeBytes, sha256, scanStatus. Catalog authorization and server-verified scan/metadata are mandatory. No actual catalog, provider adapter, upload API, malware scanner, authentication or durable worker is provisioned by this change. Never mark files clean based on client input. Run PDF tools in a sandboxed, resource-limited separate worker; enforce tenant concurrency/rate limits, disk quota, total job deadline, cancellation, retries and capacity monitoring. Use private S3-compatible storage (or other provider implementing the contract) and PostgreSQL for metadata, jobs, source text and draft state. Keep credentials on the server.

## Remaining release gates

1. Complete isolated development PostgreSQL setup, secure identity and tenant-scoped data access. Do not use production or Falling Waters resources for development.
2. Implement versioned catalog, private resumable uploads and malware quarantine; select and test storage provider.
3. Deploy isolated OCR worker and persist page text/hash/quality status; add explicit OCR validation and total resource limits.
4. The oversized-corpus worker now performs bounded page-batch discovery and synthesizes selected verbatim evidence, with source citations and explicit limitations. Each provider request still has a 1,000-passage / 300,000-character cap. Batched findings are draft-only until a complete evidence-review and publication gate is implemented. See [large-corpus-review.md](large-corpus-review.md).
5. Connect admin-only queue, configurable providers and publication workflow; enforce source-sharing approval and costs; no raw credentials or source files in browser storage.
6. Test the actual uploaded 2008, 2014 and 2021 Falling Waters PDFs once authorized secure storage is available, compare the generated document views, side-by-side findings and risk detail with the historical benchmark, and require administrator/attorney review. Do not migrate benchmark findings to manufacture a match.
7. Validate capacity, isolation, backup/restore, mobile upload behavior and safe production rollout.

No extra hosting or credential setup is needed to review this code. No service deployment, live AI calls, real document transfer, database migration or frontend activation is performed.

## Test

Run from repository root: `node --test server/data/stored-covenants.test.cjs server/ai/covenant-workflow.test.cjs`. Tests use synthetic documents and simulated OCR/provider responses. Real OCR requires Poppler and Tesseract with English language data installed in the worker.
