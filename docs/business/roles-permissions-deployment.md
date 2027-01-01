# Roles & Permissions — development foundation

## Objective
A single HOA may have a board, committees, owners and an outside attorney. Each person may hold several independently approved roles for that HOA. A role in one HOA must not confer rights in another HOA. The platform administrator is a separate control-plane identity (no automatic HOA records access), not an HOA-assignable role.

## Default access
| Role | Default access |
| --- | --- |
| Owner | Published governance/records; own approved-lot applications and profile; eligible voting and feedback |
| Board member | HOA governance and assessment findings, internal/finance/operations originals, ACC oversight; not ACC adjudication or individual ballots |
| ACC member | ACC committee records and review, governing documents; no finance access |
| Finance committee | Finance records and finance workspace |
| Maintenance committee | Operations records and maintenance workspace |
| Attorney | Published governance and explicitly assigned document review only; no upload, approval, voting or unrestricted originals |
| HOA administrator | Tenant settings, role policy, governance operations, approved administrative records and ACC configuration; not an automatic ACC reviewer or voter |
| Platform administrator | Separate provisioning path; no implicit tenant records privilege |

Restricted legal and owner records are not broadly exposed by any default role. Publication, record assignments, verified lot access, voting eligibility and module status are independent server checks. Owner, committee and board memberships can coexist; a person with a committee role does not become an owner automatically. None of these defaults establish actual authority in a particular HOA; the board should review them before onboarding.

## Included in this change
- Explicit server capability allowlist, deny-by-default checks and trusted membership/feature/scope dependency contract. Expired grants, inactive accounts/tenants, cross-tenant policies and unknown action identifiers deny access.
- Versioned standard roles and template-limited custom roles. An HOA administrator cannot edit the administrator ceiling or create a custom administrator role. Removing a capability from a template also constrains its custom roles.
- Proposed append-only policy revisions in `013_role_policy.sql` with tenant RLS and author attribution. No migration applied or database grants created. Repository serializes revisions and rejects stale edits. Initial policy version must be provisioned securely.
- Standalone synthetic preview at `role-preview.html`; role selections remain local to that preview and never change any account. It is not yet an Administration Center tab. It does not preview actual user data or module entitlements. Deployment must serve the HTML, JS, CSS and public catalog together.

## Next: secure authentication integration (separate rollout)
1. Reuse the existing ZITADEL token/session validation and trusted actor binding; never trust the browser role, owner ID, tenant selection, or public preview. Verify issuer/audience/expiry and request origin/CSRF for mutations according to the existing authentication architecture.
2. Review live development schema and tenant placements. Add durable, tenant-scoped multi-role assignments, scoped attorney document grants, approved-lot and committee mappings, expiration/revocation, and append-only assignment audit events. Explicitly provision the initial HOA administrators; no automatic conversion of legacy roles or platform-wide access. Apply migrations and minimal grants only in isolated development.
3. Load current memberships, assignments and policy from restricted server repositories. Bind actor identity to the verified request; refresh membership/role status at authorization time. Enforce feature/entitlement gates and scope lookup server-side, including assigned legal documents. Match the existing action namespace; review remaining services and unknown actions before enabling any.
4. Mount authenticated Administration Center → Roles & Permissions with user/role assignment, standard/custom role editing, committee management, attorney grants and role preview. User/role changes require authorized, audited server operations; protect against self-escalation and removal of the last administrator. UI visibility is only navigation, not a security boundary.
5. Validate each route and direct API under every role, including own vs other lots, committee/board separation, two test HOAs, expired/revoked identity, disabled modules, multi-role union, CSRF, unauthorized uploads and direct download IDs, policy concurrency, audit and rollback. Verify with synthetic identities only, then enable selected features in a pilot.
6. Update operations/user guides with the actual login, provisioning, configuration, permission matrix, emergency access recovery and audit steps after deployment has been verified.

Do not mount these components against live HOA data until these gates pass. The existing preview and secure development probes remain unchanged. Test with:
`node --test server/security/role-policy.test.cjs server/data/role-policy-repository.test.cjs`.
