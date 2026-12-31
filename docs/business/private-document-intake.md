# Private covenant document intake — Stage 4A

Server-only reference implementation; does not automatically enable an upload route or provider.
The existing private S3-compatible bucket can be reused. Keep provider choice in a trusted
tenant placement registry; production tenant buckets and credentials must be isolated according
to the deployment model. Never accept a storage URL, bucket, tenant scope or object key from a browser.

## Operation
1. Authenticate the administrator and verify `unity.write` for the resolved HOA.
2. Reserve a random immutable version in the tenant-scoped PostgreSQL catalog. Calculate
   SHA-256 and length on the server. The intake limit is provisionally 12 MiB, PDF only.
3. Upload the exact bytes privately with a conditional create (`If-None-Match: *`). Verify
   support and overwrite rejection against the chosen S3 provider before exposing uploads.
   Mark the reservation scan_pending only after a successful write.
4. A trusted isolated malware worker reads that version and checks size, hash, and PDF signature
   before obtaining a scanner verdict. Scanner failures leave the file quarantined; a PDF
   signature is not a malware scan. Do not supply a fake clean verdict in a deployed service.
5. Select a clean version explicitly. The database enforces immutable version metadata and
   legal state transitions; selection cannot point at quarantined versions. The existing
   stored-covenants loader can consume listSelected() and the private object's stream.
6. Run bounded Poppler/Tesseract extraction in an isolated worker, preserve page numbers
   and OCR method, and require human review of incomplete or uncertain text before analysis.

Enable separate restricted catalog, intake and scanning service credentials during deployment.
Use column-level state updates; prevent direct browser calls and raw SQL access. RLS uses a
trusted, transaction-local tenant context; it is not a substitute for server membership checks.
S3 data-plane credentials stay server-side. Never expose quarantined object URLs.
Treat abandoned upload_pending reservations and inaccessible orphan objects as reconciliation
work; no automatic deletion or retries after an ambiguous object write. No overwrite or deletion
API is included. Provide retention policy and audited cleanup in a later increment.

## Tests and release gates
Run `node --test server/data/document-intake.test.cjs server/data/stored-covenants.test.cjs`.
The new mocked tests cover tenant authorization, versioning, integrity, quarantine, failed
uploads, storage key validation, and transaction boundaries. Actual storage upload/read,
conditional writes, role permissions, malware scanning and OCR worker deployment must pass
live development tests before real documents are accepted. Word ingestion, larger/resumable
uploads, upload limits/rate limiting, worker isolation/deadlines, extraction persistence,
backup/recovery of both catalog and object bytes, and production release remain separate gates.
No provider calls, real source disclosure, paid AI generation or publication are enabled.
