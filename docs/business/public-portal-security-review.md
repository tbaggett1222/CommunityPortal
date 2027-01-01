# Public portal privacy review — development release

Scope: checked the served `app.js`, source `src/App.tsx` and `index.html` in the
CommunityPortal development candidate. This is a point-in-time static source review,
not an authenticated backend penetration test or a complete Git history audit.

## Findings and remediation

- Six old comment-filter keys contained a combined lot, name and date. These
  could identify individuals even though they were described as sample comments.
  Removed the embedded keys and name-based deletion logic from both source and
  served bundle. Existing saved comments are not purged by this change.
- Four hard-coded retired lot replacements belonged to a specific community.
  Removed the mapping from public code. New browser-preview lots use their
  literal identifiers. Previously saved values are not explicitly reversed or
  deleted. Existing locally mapped records may require review against the new
  synthetic roster; verified tenant lot mappings must be managed privately,
  not built into shared frontend assets.
- No matches were found in the three audited files for obvious email, phone,
  database connection URI, common secret-token, embedded file, compound
  lot-identity or street-address patterns after remediation. Automated pattern
  checks are a regression guard, not proof of absence of every sensitive value.
- The static page is a browser-only development interface. Admin aliases and
  local session/storage are not server-verified authorization. Local password
  handling is not production authentication. Source and bundle both now
  explicitly warn against real owner names, passwords, ballots and attachments.
  The real development session service and tenant access controls must be
  integrated and verified independently. Do not use the public preview for
  production data, approvals, voting, financial records or document storage.

## Remaining production gates

1. Audit the entire repository, build artifacts, publishing locations, prior
   Git history and browser storage separately. Previous public Git commits may
   still contain the removed values. No history rewrite, deletion or exposure
   validation was performed. Assess whether the entries are real versus
   fictional and which privacy/notification or repository-access measures
   are appropriate before any history rewrite or migration.
2. Replace browser-only sign-in with server-verified ZITADEL sessions, explicit
   tenant membership and role capabilities; enforce permissions and lot
   assignments in the backend, not based on browser-provided names or roles.
3. Separate the synthetic preview from secure tenant data, block legacy
   unverified sync, and move private records, configuration, credentials,
   ballots and attachment versions behind authenticated services. Plan the
   migration without deleting existing legitimate browser records.
4. Test isolation, audit history, attachment quarantine and tenant recovery
   before any real HOA onboarding. No live database or runtime grants were
   changed by this review.

The new sample ACC projects contain synthetic IDs and generic scenarios only;
they intentionally remain in the development preview.
