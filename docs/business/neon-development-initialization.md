# One-time Neon development database bootstrap

Use only when the development schema is empty (as confirmed in Neon Tables).
This is a convenience wrapper around reviewed repository SQL migrations 001–004,
not an automatic deployment or a full migration of the legacy portal data.

1. In Neon Console, select **CommunityPortal → development → Postgres database
   → SQL Editor**. Choose **communityportal_dev**, and the migration owner
   role (currently neondb_owner if that remains the database owner).
   Do not select production, communityportal, or neondb. The database-name
   guard does not distinguish two Neon branches with the same database name;
   verify the branch in the Console before running.
2. Open server/staging/bootstrap-development.sql in GitHub and copy its entire
   raw contents. Paste into SQL Editor and run once, as one complete statement.
   It checks the database name, schema privilege, and absence of existing
   relations before creation; the DO block is one atomic PostgreSQL statement.
   An error aborts the initialization. Do not rerun or modify the guard to force
   a nonempty database; inspect the result first.
3. Refresh Tables, expand communityportal_dev → public. Expected: nine
   communityportal_* tables (AI settings/reports, tenants/memberships, support
   settings/credentials/reports/usage/rate). Run the following separate
   read-only query to verify their row security flags:

   ```sql
   SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled,
          c.relforcerowsecurity AS rls_forced
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relkind='r'
   ORDER BY c.relname;
   ```

   All nine rows must have both flags true. This checks metadata only, not
   actual access isolation. Do not share table rows or credentials.
4. No credentials, users, tenants, grants, API keys or existing resident data
   are seeded. Do not connect the application with the owner account. Next,
   provision restricted runtime/identity roles and their reviewed grants,
   test real PostgreSQL RLS with synthetic tenants, configure verified login,
   then configure and test the secure development backend. This manual
   bootstrap does not run the old GitHub initialization job or its role
   provisioning. No Grok generation or charges are activated.

The static tests verify exact source parity, guard placement, expected tables,
and no destructive operations or role grants. They do not execute the DDL on
a PostgreSQL server; actual Neon execution and real RLS/grant testing are still
required. This is only the foundation schema for AI and support, not the full
document storage, OCR, voting or resident-data migration.
