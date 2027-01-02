# Secure document browser upload: development acceptance

This development host is isolated to the existing verified synthetic HOA and test identity.
The original server-generated fixture workflow remains available. Download an existing verified
fixture PDF and upload it into the selected document category using the new multipart form.
The server accepts only the exact fixed synthetic PDF bytes, before creating a catalog record
or transferring bytes to storage. Titles are synthetic, filenames do not become object keys,
the multipart request is capped at 64 KiB, and the category, membership, exact origin,
one-use form token and expiry are revalidated. Failed/incomplete versions cannot be opened.

## Optional local malware scanner

The browser fixture upload can optionally use a local ClamD daemon through
`PORTAL_SUPPORT_DOCUMENT_CLAMD_SOCKET` (absolute path such as
`/run/clamav/clamd.sock`). It is not configured by default. Do not set the variable on the
current free web instance until a properly isolated daemon is running.
No public or third-party scanning endpoint is used. The scanner verifies the bytes retrieved
from private storage against recorded SHA-256, and only a definitive scanner response may
advance the upload. A failed scanner leaves the catalog version quarantined.
A scanner-positive result rejects the version. Existing fixture-only records are not retroactively
represented as malware-scanned; scanner-path IDs distinguish the two.

Before enabling real upload: provision and validate an isolated scanner with sufficient resources
and up-to-date signatures, local socket permissions, appropriate input/stream limits,
fail-closed partial/limit/unsupported/encrypted file handling, ongoing health checks,
durable audit and retry/recovery, and scanner tests with known benign and standard safe test
samples. No scanner infrastructure is provisioned by this PR. The development UI never accepts
real HOA files. Do not send document content to Claude or any other AI until scanning,
tenant access, extraction, provider configuration and approval controls are validated.

Claude document intelligence is distinct from malware scanning; configure the approved provider
per HOA, with single-document and multi-document jobs kept separate.

## Acceptance after deployment
1. Sign into the development host and open Secure document workspace.
2. Download the existing verified synthetic PDF.
3. Upload that file under a different sample category (ACC guidelines or contractor invoice).
4. Confirm the new immutable fixture record is visible and can be reviewed/downloaded.
5. A modified or unrelated file must be rejected without storage. Do not test with real HOA files.
6. When a scanner is provisioned, separately test scan success, rejection, outage and quarantine.
