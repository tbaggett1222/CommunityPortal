# Records Management — development integration and release gates

This is a development-only deployment plan for the private, categorized PDF repository.
No document upload routes, real malware scanning or real HOA data are enabled by merging this change.

## Verified prerequisite and outstanding schema change

On the Neon CommunityPortal development branch, database communityportal_dev, the
document_versions and document_selection tables exist and both have forced RLS.
The catalog category column is not yet present. Do not rerun migration 009.
Migration 010_document_categories.sql is required. Confirm that any existing catalog
entries are exclusively CC&Rs before applying its default classification.
Test migration 010 on a disposable child of the development branch, not the default
production branch; review results before applying to development. Do not use a
migration tool that implicitly targets the default branch. Apply the full migration
as a single transaction (including the two trigger functions); do not split function
bodies at semicolons. Check database and branch in the operator console before applying.
A development dry run is not a production deployment.

## Restricted service connections

Use dedicated non-owner, NOINHERIT, NOBYPASSRLS roles; no public grants,
no identity-credential access, no schema CREATE, and no membership in elevated roles.
Separate intake, scan and catalog/read privileges. The scan role must only update
the state field and read the metadata it needs. Route all access through trusted
server-side tenant resolution and transaction-local scope. Do not reuse the review
queue credential or expose database URLs in client settings. Review explicit column
and table grants and verify role restrictions and cross-tenant behavior with synthetic rows.

## Scanner

The clamd-scan.cjs adapter implements a private local Unix socket, ClamAV INSTREAM,
SHA-256 verification of the exact bytes, bounded response and a timeout. It emits
clean only for a complete affirmative scanner reply; positive detections reject;
unavailable, malformed or incomplete responses never clear quarantine.
Pass its scanBytes function to createDocumentScanner from document-intake.cjs.
The adapter is not a scanner daemon and does not install one or add a paid service.
Use an isolated worker containing a maintained ClamAV daemon, private socket with
restricted filesystem permissions, up-to-date signatures and limits that cover the
12 MiB upload cap. Disable public scanner ports. Configure limits on scan size,
recursion, decompression, time and signature age; treat scan limits and stale
signatures as failures rather than clean. Confirm these settings with actual engine
tests, including clean and standard antivirus test fixtures, scanner outage,
oversized/unsupported inputs, and incomplete scans. Do not deploy a test double.

## End-to-end verification (synthetic data only)

1. Apply and verify migration 010 on the development branch; verify no production
   changes and no unintended changes to real records.
2. Use verified development identity and tenant placement; create a randomly named
   synthetic test record in a dedicated test tenant. Use private object storage
   with server credentials scoped to the test tenant and conditional immutable writes.
3. Confirm upload_pending -> scan_pending, matching SHA-256, denial of overwrite,
   no anonymous access, and no read/download/print while quarantined.
4. Run the actual scanner and test rejection, timeout and outage. Confirm that only
   clean synthetic documents can be retrieved by authorized roles, that non-CC&R
   categories cannot be selected for covenant analysis, and that a second HOA cannot
   see metadata or fetch files. Verify restricted categories such as invoices are
   denied to ordinary members.
5. Verify audit and retention behavior, document version recovery and matching object
   bytes. Provide an explicit cleanup/rollback plan for synthetic objects and catalog
   records. Do not claim a database rollback deletes independently stored objects.
6. Only after the above passes, mount the trusted records HTTP service with verified
   session and CSRF protection in development. Test review, download and print with
   synthetic records. Keep legacy static preview disconnected and real uploads disabled
   until a separate release gate approves them.

## Local tests

Run node --test server/data/*.test.cjs. Scanner protocol tests use a mocked transport
and cover exact-byte framing, positive and negative responses, truncation, oversized
replies, wrong hashes, abort and timeout. They are not live ClamAV tests.
