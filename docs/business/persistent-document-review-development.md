# Persistent document intelligence — development validation

Existing Records Management, Single CC&R Assessment and Covenant Unification preview links remain unchanged. They link to the authenticated development report; no public or resident report is published.

This first persistence increment adds draft storage for known, server-generated fictional document revisions only. It does not accept real HOA files or introduce automatic AI processing.

- A unique fingerprint combines the review mode, ordered fictional PDF SHA-256 values and review revision. A durable database claim must succeed before a provider is called.
- A saved draft records the original private catalog document IDs, immutable version IDs and hashes. On display after restart, the catalog must still contain the matching clean source versions. Evidence is validated again.
- Reading a saved draft never calls Render or Claude. Failed or interrupted jobs are not automatically retried. Concurrent claims are excluded, including between processes.
- The development test role still requires HOA membership and document governance read/write and unity write. The table uses forced row-level security and restricted grants. No publication path is added.

## Activation and fixture reuse

1. Review and apply server/staging/proposed-review-drafts-development.sql only to the explicitly approved development database after a backup/role review.
2. Verify RLS and role grants using the actual database. Do not apply to production.
3. Persistent mode selects existing clean server-owned fictional versions matching the expected title, SHA-256, byte size and document-ID prefix. Selection is deterministic (newest clean match, stable ID tie-breaker); content is verified before Render and again before Claude. No new upload, rescan state mutation, or fixture quota increase is permitted in this mode. Missing or invalid fixtures fail closed; earlier transient reports are not migrated.
4. Set PORTAL_SUPPORT_DOCUMENT_REVIEW_PERSISTENCE=yes in the development web service only once approved. With the flag unset, the existing verified preview behavior is unchanged. When enabled, unavailable persistence fails closed. Confirm read, duplicate prevention, restart and cross-tenant isolation using synthetic data.
5. Real HOA upload, multi-page extraction, version selection with immutable version-specific cache keys, administrator approval/publication, production permissions and user-facing HOA report integration require separate implementation and testing. The current test uses known fixture hash sets, not arbitrary uploaded documents.
