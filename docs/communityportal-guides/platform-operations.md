# Platform Operations Guide — production readiness baseline

Status: development and planned production controls; 2026-12-30. No production infrastructure is provisioned by this document.

## Current development operations
The isolated development service uses Render hosting, Neon PostgreSQL and ZITADEL. Sign in using the designated synthetic test identity, then Administration Center > Database & Integrations > Test secure connection. Review verified operational and registry reads, identity and membership status, and UTC timestamp. The read-only view does not prove production readiness or disaster recovery. Do not use real HOA data. Inspect sanitized logs only in the correct development service. Never put credentials or private records into documentation, logs, AI prompts or source control. The existing public portal has not been migrated.

## Mandatory production database and continuity requirements
Database protection is the highest priority. Implement and test high availability/failover, point-in-time recovery, independent encrypted backups under separate access controls, region/provider loss recovery, and tenant-specific recovery before onboarding paying customers. A replica is not a backup. Protect documents/object storage, ballots and audit trails, membership, legal records, authorization metadata, configuration and necessary recovery secrets separately and consistently.

Proposed engineering objectives (not contractual guarantees): 99.9% or better availability; RPO <= 5 minutes and RTO <= 1 hour; independent daily backup; daily retention 30 days and monthly retention up to 12 months subject to privacy/retention obligations; daily verification and quarterly recovery drills. Measure each objective using realistic datasets; document deviations and obtain approval before committing SLAs. Voting needs transactional durability, reconciliation, integrity/audit evidence and an explicit election recovery process. No backup or replica should be treated as sufficient until a separate restore has been verified.

## Per-HOA database architecture options (design decision pending)
Provide a managed service and an advanced customer-managed supported PostgreSQL option. Evaluate independently provisioned database projects/instances per HOA versus separately isolated databases in shared infrastructure; dedicated compute/instances may have higher costs than separate databases on shared compute. A logical database, branch, separate schema and dedicated database instance are not interchangeable. No tenant may access another tenant's data. Keep a separate minimal platform control plane for tenant routing, subscriptions and encrypted credential references. Derive approved tenant routing on the server from verified identity and membership; no user-controlled connection strings or fallback to another customer's database. Validate provider compatibility, TLS and permissions; automate provisioning, migrations, backup monitoring, health, restore and deprovisioning before offering customer choice. Evaluate cost, operational capacity, isolation, region failover, recovery granularity and provider plan limitations. No per-HOA provisioning exists in current development.

## Restore and disaster recovery release gates
- Test point-in-time recovery and independent backup restoration to an isolated destination, with version and integrity checks.
- Verify one HOA can be recovered without overwriting other tenants' data; authorize the recovery, reconcile legitimate newer transactions and immutable/audit records, compare counts, verify references and permissions, and perform controlled cutover/rollback. Never silently overwrite live ballots.
- Verify document-object and database consistency; restore necessary configuration and secure credentials without exposing them.
- Test alternate region/provider recovery and application/authentication integration; validate failover, recovery time and recoverable data point.
- Monitor backup age/failures; alert responsible operators, document escalation, recovery steps, customer communications and fallback. Establish emergency authorized administrator succession and incident response.
- Document managed vs customer-owned database responsibility, contractual service levels, consent/retention, secure deletion and recovery responsibilities. Do not promise unverified provider capabilities.

## Release management
Separate development, staging and production environments with separate data, identity configuration and credentials. Require peer/owner approval, build/test and security regression checks, staged migrations, backups/recovery evidence, versioned deployments and rollback plan. Use controlled tenant-scoped feature flags for pilots. Update applicable guides, release notes and approved AI support content only for verified deployed behavior. Maintain DR and BC runbooks and drills as production gates. Providers must be supported and validated individually; no untested production switching/restoration is enabled.

## Branding and platform administration
Maintain configurable product identity separately from HOA-specific branding. Domain changes require testing authentication callbacks, certificates, CORS and integrations. Super administrator configuration and dedicated read-only legal counsel access must be isolated from customer roles. Publishing legal conclusions requires source evidence and appropriate legal review. These capabilities are planned until verified.
