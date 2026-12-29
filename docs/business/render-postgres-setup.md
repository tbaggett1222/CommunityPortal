# Provision CommunityPortal's dedicated Render PostgreSQL

This is infrastructure only. The current portal uses browser storage and JSON exports.
The existing server/index.cjs uses a local JSON file and /api/portal/*, whereas the
administration database controls call /api/db/*. Do not deploy the existing server
as a public production API or enter its URL in the new Database & Backup tab.

## Provision

1. Export a full JSON backup from Administration > Database & Backup and store it
   securely in an approved local location. Do not commit or upload it to GitHub.
2. Merge this PR, then in the Render workspace choose Blueprints > New Blueprint Instance.
3. Connect tbaggett1222/CommunityPortal; choose branch main and name BP_CommunityPortal.
4. Set Blueprint Path to render-database.yaml (not render.yaml, which is the existing
   static website definition).
5. Verify the preview shows exactly ONE new Postgres database, communityportal-db,
   with database name communityportal, Virginia, 0.1 CPU/256 MB, 5 GB storage,
   PostgreSQL 18, and no public IP allowlist. Stop if Render proposes modifying
   any existing resource or the existing Falling Waters Blueprint.
6. Review actual billing and approve deployment only if acceptable. The database
   can accrue charges as soon as provisioned. Storage auto-scaling is off for
   initial cost control; monitor usage and increase deliberately before capacity
   runs out. The database region and major version cannot be changed in place via
   this Blueprint; future backend must use the same region.
7. Once Available, check the database dashboard's Network settings: no external IPs
   should be allowed. The internal connection string is a secret; do not paste it
   into chat, GitHub, frontend code, or the portal's Database API URL field.

## Before connecting live portal data

The database starts empty. The next PR must wire a PostgreSQL driver, reviewed
versioned migrations, separate least-privilege app and migration roles,
trusted server-side identity and tenant authorization, and compatible /api/db/*
endpoints. Use a backend-only DATABASE_URL (Render fromDatabase connectionString)
or a restricted app role credential; do not use the database owner for normal data
requests. Validate an authenticated backup/restore round trip with synthetic data,
including uploaded document assets, tenant isolation, and recovery.

Only then enter the new public HTTPS API host in the portal and migrate real data,
after exporting and verifying a separate local backup. Do not reuse the Falling
Waters API host or database. Existing AI SQL under proposed-migrations must be
reviewed and has not been applied. The static hosting Blueprint remains unchanged.
