# Database hosting portability (foundation)

## Scope of this release

Do not deploy Render `render-database.yaml` while hosting is undecided. The existing
Render Blueprint remains unchanged and no hosting service is provisioned by this
change. Current browser JSON and exports continue unchanged. The Administration
Center > Database & Backup page has a device-local hosting preference draft for
approved full admins. It is not tenant-specific server state, a submitted request,
active placement, or a provider connectivity indicator. It does not store passwords,
connection strings or pool IDs, or trigger a migration, sync, provisioning or billing.
Existing API controls still require a separately deployed, authenticated compatible
backend; do not point them at a raw Postgres endpoint or Falling Waters API.

## Deployment model

The catalog defines PostgreSQL host candidates: Neon, Render, Supabase, Amazon RDS,
Azure Database for PostgreSQL, and other approved PostgreSQL. Actual eligibility is
set by trusted platform policy, not by the public list. All use the same logical
schema; non-Postgres engines require separate adapters and migration tests.

* **Platform managed (`shared`)**: the platform operates a shared pool with verified
  tenant-scoped access and row-level security. Plans and cost are platform controlled.
* **Dedicated (`dedicated`)**: each approved HOA is bound to its own pool. The pool
  registry records the tenant ID; it cannot serve another tenant.
* **Bring your own database (`byodb`)**: platform onboarding validates the owner's
  authorization, connectivity, TLS, schema/version, least-privilege credentials,
  recovery and network policies. Never accept an arbitrary URL or credential from a
  browser or have a public endpoint connect to an unapproved host.

`server/data/database-placement.cjs` is a server-only foundation. The preference
service receives injected authorization, policy and request persistence services.
An authorized preference request is pending platform review, not a change in the
active placement. `createProviderAwareRouter` receives trusted active placement lookup
and registered server-side node-postgres-compatible pools, verifies mode, engine,
host provider, tenant binding and activation, then delegates to the existing
PostgreSQL repository. No fallback to a different provider or tenant is permitted.
The registry is a platform-owned immutable snapshot; a real deployment can update
approved placements atomically after validation and rebuild pools on credential
rotation. The existing adapter currently covers AI settings and reports only;
portal records, assets, voting, identity, and backup/restore are not yet migrated.
Mock tests demonstrate routing behavior, not real database authentication or RLS.

## Initial Neon development option (not provisioned)

If approved, create a new project at https://neon.com/ in a region close to the
future API. Do not use the Falling Waters database. Verify current plan limits,
choose an isolated development database, and keep the database connection string
in the future backend host's secret environment. Use verified TLS for external
Postgres connections and restrict permissions/network exposure according to provider
capabilities. Do not paste a connection string into GitHub, the portal or chat.
Use direct connections for migrations where required, and select compatible pooling
for application transactions; test transactional tenant context on the actual pool.

Before connecting live HOA data, implement trusted identity/authorization and
compatible `/api/db/*` services, a real driver and connection bootstrap, complete
versioned migrations with separate DDL and least-privilege runtime roles, a durable
preference-request and platform-approved placement store, and end-to-end backup,
restore and cross-tenant denial tests. Provider-specific infrastructure must remain
separate from the app schema. JSON exports remain a safety net during migration.

## Provider cutover checklist

1. Review provider costs, location, TLS, backups, network policy, extensions,
   supported Postgres versions and resource limits. Approve a specific tenant target.
2. Establish separate migration and runtime roles; apply reviewed migrations and
   verify the target schema and RLS enforcement using a restricted runtime role.
3. Export and validate source backups including uploaded files; stage and restore
   into the target. Verify counts, checksums, records, identity and authorization.
4. Quiesce writes or use an explicitly engineered replication/catch-up process.
   Verify freshness and test the actual backend with synthetic data before cutover.
5. Atomically change the platform-controlled active placement only after approval.
   Do not use a browser dropdown to switch live data stores. Record change and audit.
6. Monitor queries and recovery; retain the previous database under a defined
   retention/rollback plan. Reconcile writes before rollback, never blindly restore.

## Validation

Run `node --test server/data/postgres.test.cjs server/data/database-placement.test.cjs scripts/database-preference-ui.test.cjs scripts/database-admin.test.cjs`.
Update the public catalog in `config/database-providers.json` and run
`node scripts/sync-database-preference-ui.cjs` to keep source and runtime synchronized.
