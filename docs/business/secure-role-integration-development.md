# Secure roles integration — isolated development host

This rollout targets the existing secure Render development branch (`chatgpt/communityportal-support-dev`), **not** the public GitHub Pages preview or production. The existing ZITADEL authorization-code/PKCE sign-in, token introspection, five-minute server-side session, expected synthetic identity and test-HOA membership checks remain intact.

## What is added
- Append-only role assignment events (grant/revoke/expiration) and immutable policy revisions with forced tenant row-level security. A role exists only if explicitly provisioned; legacy membership roles do not become new roles automatically.
- A restricted identity-reader repository obtains a coherent current membership, latest grant/revoke events, and policy version in one read-only transaction. Each query also filters the tenant and actor. No database owner credentials are accepted by the runtime.
- The new GET-only `/admin/roles` route is available only if explicitly enabled and after verified ZITADEL session and membership checks. It rechecks the independently provisioned HOA role and denies the other synthetic HOA. The route has no writes or record access. Other existing probe routes retain their own controls; this does not enable authorization for real records.
- The read-only display shows a short allowlisted set of configured capabilities, not actual endpoint availability. No user ID, secrets or access token are returned.

## Deployment checklist
1. Merge this pull request into the development host branch. Keep the Render service on that branch. Do not change the public portal authentication.
2. In Neon, confirm project **CommunityPortal**, branch **development** (not production), database **communityportal_dev** and migration owner. Inspect schema before applying. Run the single atomic script [bootstrap-role-check-development.sql](../../server/staging/bootstrap-role-check-development.sql). It creates 013/014, explicitly provisions one existing active synthetic administrator, grants SELECT only to the existing identity reader, and refuses ambiguous or already-initialized state. Do not paste credentials or change any password. The script cannot itself verify the Neon branch; verify it before execution.
3. On the existing **communityportal-support-dev** Render service, add only the following non-secret opt-in flag: `PORTAL_SUPPORT_ROLE_CHECK=yes`. Preserve all existing environment variables, ZITADEL credentials, identity-reader connection URL and development/generation-disabled flags. Deploy the merged source. No extra database password is needed.
4. Sign in using the existing **Test secure session** action. Open **Test roles and permissions** on the session page, or **Administration Center → Roles & Permissions**. Expected message: **Verified session and database-backed role policy**, policy version 1, other test HOA access denied. HOA administrator is eligible for role configuration and ACC oversight, not automatically ACC review, voting or assigned attorney access. The page itself is read-only.
5. Test sign-out; direct access to `/admin/roles` without a valid session must require sign-in. Changing a tenant in a URL or POSTing to this endpoint does not grant access. The synthetic test uses the existing session and no real HOA data.
6. If the test is not ready, remove the opt-in flag (or set it to `no`), redeploy and leave the database tables intact until a reviewed rollback. Do not drop tables or change credentials to debug.

## Still required before real users
Provision independent synthetic users for owner, Board, ACC, Finance, Maintenance and attorney in ZITADEL; implement secure audited membership/grant management with a separate writer and administrative escalation protections; scoped attorney and approved lot checks; module entitlement wiring per action; full authenticated workspace navigation and direct API tests; verify tenant-specific recovery and document permissions. Keep real HOA data disabled until all are proven. Synchronize reviewed shared migration and role repository code back to main after the development integration is validated.

## Local verification
Run from the repository root:
```
node --test server/staging/support-entry.test.cjs server/staging/support-role-session.test.cjs server/staging/support-role-check.test.cjs server/security/role-policy.test.cjs server/data/role-membership-repository.test.cjs
```
These tests mock the provider and database connection. They are not evidence of live ZITADEL or database deployment. A live development test is required.
