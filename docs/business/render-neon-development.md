# Development-only Render API + Neon setup

This is a separate, optional free-instance **test service**, not a production
portal backend. It exposes only GET/HEAD /health (process liveness) and /ready
(restricted database role and AI schema readiness; cached for 30 seconds).
No browser CORS, login, resident data API, migration API, or legacy JSON sync
is exposed. Do not enter its URL in the existing Database & Backup API URL field.
No Render database is created. The existing Render Blueprints, GitHub Pages
site, Falling Waters, and production Neon database are not modified.

## 1. Initialize using the native Neon GitHub integration

This replaces the manual owner URL and expected-host configuration for the
GitHub Actions workflow only. The provider-neutral local runbook remains
available for other PostgreSQL providers.

- In Neon, ensure the CommunityPortal project is connected to the
  tbaggett1222/CommunityPortal GitHub repository under Integrations.
  The integration creates NEON_API_KEY (repository secret) and NEON_PROJECT_ID
  (repository variable). Never copy the key into chat or code. The integration
  key is a management credential, not an app runtime credential. Limit repository
  write access, review workflow changes, and prefer a project-scoped key if
  available. Do not give the key to Render.
- Verify the project contains its production branch and existing development
  child branch with communityportal_dev, owned by neondb_owner. Keep development
  synthetic-only. Rotate any previously exposed owner passwords in every
  affected branch; the workflow retrieves the current owner URI automatically.
- Keep the existing neon-development GitHub environment restricted to main
  and retain only its PORTAL_RUNTIME_PASSWORD secret: a distinct 32–128
  character URL-safe random password (letters, digits, underscore, hyphen).
  Save it privately for the Render setup. If a previous migration created
  the runtime role, retain its original password. The migration never resets
  that role automatically.
- Remove obsolete PORTAL_MIGRATION_DATABASE_URL environment secret and
  PORTAL_EXPECTED_DB_HOST repository/environment variable after confirming
  this updated workflow is merged. They are no longer read by GitHub Actions
  (the Render service still needs its own expected host and runtime URL).
  Do not delete NEON_API_KEY or NEON_PROJECT_ID while using this integration.
- Actions > Initialize Neon development database > Run workflow. Select main
  and enter communityportal_dev. The workflow uses read-only Neon management
  API calls to check the project name and ID, uniquely identify the development
  child and its database and direct read-write endpoint, retrieve its owner
  URI and independently compare the hostname, role and database before
  calling the existing migration and restricted runtime probe.
- A successful log reports the verified development hostname (non-secret),
  schema initialization and isolation probe. No URI, key, or password is
  logged. The owner URI is used in process memory only, never written to
  files or passed to Render. If the workflow fails, do not deploy; examine
  the safe stage-specific diagnostic. Migration may have committed before
  the verification failed.

## 2. Deploy the separate Render development web service

In Render > Blueprints > New Blueprint Instance, pick
tbaggett1222/CommunityPortal on main. Set Blueprint Path to
render-backend-dev.yaml and use a new Blueprint name such as
BP_CommunityPortal_DEV_API. Do not use render-database.yaml. Verify exactly
one free web service and no database or other paid resources in the estimate.
Stop if an unexpected fee appears; workspace usage may still have limits.

For the prompted environment values:
- PORTAL_EXPECTED_DB_HOST: same direct development hostname as above.
- PORTAL_RUNTIME_DATABASE_URL: restricted role URL on that same hostname and
  communityportal_dev database. Use the password you generated in step 1, not
  neondb_owner's password. Example (all placeholders, not a valid credential):

  postgresql://communityportal_dev_runtime:YOUR_RUNTIME_PASSWORD@YOUR_DIRECT_DEV_HOST/communityportal_dev?sslmode=require&channel_binding=require

Do not add owner credentials or migration settings to the web service. It
rejects those at startup. The build installs dependencies and runs tests.
Auto-deploy is off; review and manually deploy future changes.

## 3. Verify the backend

Once Render reports Live, open its actual service URL plus /health (expect
HTTP 200 with {"status":"ok"}) and /ready (expect HTTP 200 with
{"status":"ready"}, or HTTP 503 with {"status":"not_ready"}). A free Render
instance can sleep, so allow time for cold startup. The health check uses
/health rather than repeatedly querying Neon. Neither path discloses the
database hostname, version, role, password or actual records. Readiness is a
coarse indicator, not a complete authorization or security test.

No live deployment is performed by this PR. No portal UI change occurs when
this is merged. Next, implement trusted identity/HOA membership, admin-only
database settings APIs, tenant-scoped data endpoints and migrations for the
rest of the portal. Only then connect the Administration Center and import
real data. Free Render instances are unsuitable for public production; they
are subject to cold starts, usage limits and outbound traffic restrictions.
