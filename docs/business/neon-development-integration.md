# Neon development database integration — first live smoke test

## Boundaries

This change installs a pinned PostgreSQL driver in an isolated staging package, a
versioned AI settings/reports migration, a restricted runtime role, and a
synthetic transactional connectivity/RLS check. It does not deploy anything,
change the main application, expose an HTTP API, authenticate actual residents,
create full portal schema, import HOA data, or connect to Neon automatically.
The browser's current local login cannot authorize database requests. A trusted
identity provider and tenant membership enforcement must be wired before any web
API is deployed. The existing JSON server is not a secure production backend.

## Neon Console (development only)

1. Open the CommunityPortal project. Leave `production` and its existing
   `communityportal` database unchanged. Select **Branches**, then **Create child
   branch**, with parent `production` and name `development`. Keep within the
   selected Free plan; review estimated usage if shown.
2. While viewing `development`, choose **Postgres database > Databases > Add
   database**. Name it exactly `communityportal_dev`, owned by the existing owner
   (for example `neondb_owner`). This different name is an intentional fail-closed
   guard. Do not create it on the production branch.
3. In **Connect**, explicitly select `development`, `communityportal_dev`, and
   the owner role. Turn off connection pooling for these development commands.
   Save the direct PostgreSQL connection URL to your local password manager or
   secure environment file outside the GitHub repository. Copy its hostname
   (excluding credentials and port) as the expected development host. Do not use
   the production branch's hostname; a database name alone does not identify a
   Neon branch. Do not paste credentials into chat or the website.

## Run the migration from a local Git checkout after this PR is merged

From the repository root, using Node 22+:

```sh
npm ci --prefix server/staging
npm test --prefix server/staging
```

Use a private environment file outside the repository (owner-only filesystem
permissions) or a trusted secret manager. The file below is a **template** and
contains no actual credentials. Use a locally generated random URL-safe password
of at least 32 characters for the restricted role. Keep all passwords private.

```dotenv
PORTAL_DB_ENV=development
PORTAL_CONFIRM_DEVELOPMENT_MIGRATION=communityportal_dev
PORTAL_EXPECTED_DB_HOST=<direct development endpoint hostname>
PORTAL_MIGRATION_DATABASE_URL=<direct development URL for owner>
PORTAL_RUNTIME_PASSWORD=<random private URL-safe password of at least 32 characters>
```

Then run the command with the private file (substitute its real local path):

```sh
node --env-file=/path/to/private-development.env server/staging/migrate.cjs
```

The script refuses a non-development database name, mismatched hostname,
unconfirmed migration, or insecure URL options and enforces certificate-verified
TLS. It creates an owner-managed migration ledger and AI-only schema, enables and
forces RLS, creates `communityportal_dev_runtime` using SQL (not a console-created
privileged role), and grants only the AI adapter's required read/write permissions.
It does not change an existing runtime role password. If the role already exists,
use its original password; do not rotate or delete any role automatically. Never
run this script using production credentials. Do not edit the applied SQL; add a
new versioned migration later.

## Verify with the restricted role

In your private runtime environment file add `PORTAL_DB_ENV=development`,
`PORTAL_EXPECTED_DB_HOST` as above, and `PORTAL_RUNTIME_DATABASE_URL` pointing to
`communityportal_dev` on the same development endpoint, using
`communityportal_dev_runtime` and the generated password. Keep the owner URL out
of the runtime environment. If constructing the URL, URL-encode the password or
use the URL-safe generated value. Use the direct endpoint for the smoke test.

```sh
node --env-file=/path/to/private-runtime.env server/staging/check.cjs
```

The probe verifies that the runtime role is not privileged, a member of other
roles, or a table owner; that it lacks destructive grants and schema creation;
and that row-level security is forced on both tables. It inserts synthetic AI
settings and report data within an uncommitted transaction, changes the scoped
tenant, checks denial of reads and writes to the other tenant, and rolls the
transaction back. No real HOA data is involved. This check does not verify trusted
end-user authentication, which must enforce tenant membership before setting the
tenant context, nor does it implement portal backup/sync routes.

This staging package has no effect on GitHub Pages or the Render Blueprint. After
successful live verification, choose the server authentication approach (e.g.
a standard OIDC provider) and implement trusted identity, HOA membership,
transaction-safe tenant routing and full portal schema before migrating any
existing records or configuring the UI's Database API URL.
