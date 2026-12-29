# Development-only Render API + Neon setup

This is a separate, optional free-instance **test service**, not a production
portal backend. It exposes only GET/HEAD /health (process liveness) and /ready
(restricted database role and AI schema readiness; cached for 30 seconds).
No browser CORS, login, resident data API, migration API, or legacy JSON sync
is exposed. Do not enter its URL in the existing Database & Backup API URL field.
No Render database is created. The existing Render Blueprints, GitHub Pages
site, Falling Waters, and production Neon database are not modified.

## 1. Initialize the Neon development schema using GitHub Actions

If the local Cursor execution environment cannot reach npm, use the manually
triggered GitHub-hosted runner instead. Review and merge this PR first. Only
run reviewed main-branch code. Never supply production credentials.

- In Neon, choose the CommunityPortal project, development branch,
  communityportal_dev database, neondb_owner role, and disable pooling. Reset
  previously exposed passwords before copying a new URL. Keep this development
  branch synthetic-only; if it was cloned from production, verify it contains
  no sensitive data. PostgreSQL roles can have database-level permissions
  beyond the two AI tables; this is not a full tenant security certification.
- In GitHub repository Settings > Environments, create **neon-development**.
  Set deployment branches to Selected branches and tags, allow main only;
  add a required reviewer if available and appropriate. Do not put these
  credentials in repository-wide secrets, files, workflow inputs or chat.
- In this environment, add an environment **variable** named
  PORTAL_EXPECTED_DB_HOST containing the direct development hostname only
  (no scheme, username, password, port, or /database).
- Add two environment **secrets**: PORTAL_MIGRATION_DATABASE_URL containing
  the full direct owner URL, and PORTAL_RUNTIME_PASSWORD containing a new
  distinct 32–128 character URL-safe random password (letters, digits,
  underscore, hyphen). Save the runtime password privately in your password
  manager; use a generated password, never a shared example.
- Actions > Initialize Neon development database > Run workflow. Select main
  and type communityportal_dev in the confirmation field. Wait for the run
  to finish and verify that the final step says schema v1 initialized and
  the restricted-role isolation probe passed and rolled back.
- If a previous run created the runtime role, it does not change the password;
  use the original runtime password. If initialization fails, inspect the
  generic failure and do not repeatedly recreate roles. The migration might
  have committed before the verification failed.
- After a successful run, remove both environment secrets unless you need
  them for another explicitly approved migration. Keep passwords securely
  in a password manager. The owner URL is not needed by Render at any point.
  If environment secrets are unavailable on your GitHub plan, use the local
  runbook instead (do not upgrade or weaken secret scope without approval).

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
