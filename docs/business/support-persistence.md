# Administrative support persistence — proposed, not deployed

PR 72 prepares a PostgreSQL adapter for the PR 69 administrative support service
and PR 71 tenant identity layer. Neon, Render PostgreSQL and other compatible
PostgreSQL hosts can supply the trusted pool; no vendor API is required. No
existing database, identity, document, resident or covenant record is changed.

## Development verification before any live configuration

1. Review migrations 002 and 003; apply in order only to a verified development
   database. Create a separate non-owner, non-superuser, non-BYPASSRLS support
   runtime role. Grant only required table operations: settings SELECT/INSERT/
   UPDATE, credentials SELECT/INSERT/UPDATE/DELETE, reports INSERT, usage SELECT/
   INSERT and restricted UPDATE of status/usage/finalized_at. No usage DELETE,
   TRUNCATE, reserved_cents update, owner access, or public access. Use separate
   identity reader and migration roles. The tenant GUC is bound by trusted
   server code, not an independent identity boundary. Test real multi-tenant
   RLS, role privileges, concurrent transactions, recovery and rollback.
2. Bind the pool to createSupportPostgres({pool, quoteMaxCents}). Compose
   repositoryForTenant, reserveBudget, recordUsage and createSupportSecretStore
   with the existing authorized support service. Supply a 32-byte master key
   through the hosting secret manager, never GitHub Pages, the HOA admin UI,
   database, source control or logs. Plan tested key backup/rotation before
   storing live credentials. Losing the key makes existing envelopes unreadable.
3. Use the BYOK repository only with verified active tenant authorization and
   entitlements. Purpose and tenant/provider are authenticated in AES-GCM AAD.
   No platform key is accepted by the tenant credential repository. Platform
   billing remains blocked in this phase; add a separate operator-managed
   credential resolver, global payer cap, usage reconciliation and approval
   before enabling it. Standard guides remain free of provider calls.
4. Implement a trusted, versioned, current maximum-price quote for the complete
   selected model request, including prompt overhead, output/reasoning, rounding,
   any enabled tools and other billable dimensions. Return null on unknown or
   stale price, unsupported model or unbounded costs. Do not enable a live route
   without this validated quote. No rates are hardcoded in this PR.
5. Reservations combine all BYOK providers per HOA per UTC calendar month.
   A locked settings row and separate aggregate within READ COMMITTED serialize
   reservations against that tenant's current saved budget. The full amount
   remains held even if upstream fails, usage is missing or finalization fails.
   Finalization is one-time and records only allowlisted numeric usage; it does
   not refund or establish invoice cost. See PostgreSQL row-lock documentation:
   https://www.postgresql.org/docs/current/explicit-locking.html.
   This is a conservative application reservation limit, not a guarantee of
   provider charges or control over key usage outside the portal. Provider-side
   billing limits and receipt reconciliation are still required.
6. Validate approved models, login/MFA, onboarding, encrypted credential restore,
   per-tenant authorization, service rate limiting, budget races, provider
   billing and live end-to-end requests before production. Runtime code must not
   expose arbitrary SQL. Plan retention, backup and recovery for reports and
   ledger; when moving hosts, migrate settings, envelopes, reports and the
   entire active budget ledger together, preserve the encryption key, and
   prevent dual writes/duplicate calls during cutover.

Local tests use mocked PostgreSQL and synthetic credentials, including a mock
serialized reservation race. They are not actual database concurrency or RLS
verification. No provider API requests are sent. No deployment or migration is
performed. Existing standard support remains unchanged.
