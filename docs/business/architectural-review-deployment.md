# Secure Architectural Review: development foundation

This is an additive, unmounted foundation. The deployed Architectural Review remains in synthetic preview mode. Do not import browser demo records into a tenant's real database.

## Deployment gates

1. Select the verified HOA tenant database through the existing trusted placement registry.
2. Review and run proposed migration `server/data/proposed-migrations/011_architectural_projects.sql` ONLY on an approved development database first. Do not use an owner or BYPASSRLS runtime role. Create narrow role grants for SELECT/INSERT/UPDATE of projects and INSERT of events, with no UPDATE/DELETE/TRUNCATE on event history, no DELETE/TRUNCATE on projects, and no schema ownership. Do not expose DB credentials to browsers.
3. Connect `createArchitecturalService` to verified server sessions. Explicitly grant `acc.submit`, `acc.read_own`, `acc.update_own` only to approved owners with active lot assignment (the trusted registry is the source of lot authority); grant `acc.read_all` and `acc.review` separately to authorized ACC reviewers. Do not grant reviewer access merely because an account can view documents or is an attorney. The service does not itself grant these actions. Revalidate membership and lot assignment and verify mutation origin/CSRF. A reviewer is not automatically allowed to file for a lot.
4. Verify tenant isolation, own-project access, inactive memberships/lot assignments, concurrent submissions, stale updates, audit rollback, and RLS with actual PostgreSQL using only synthetic records in two development HOAs. Confirm transactions roll back when status-event inserts fail. Verify separate tenant placement and point-in-time recovery before real use. Unit tests exercise the repository using a mocked database; the SQL migration and runtime grants have not yet been exercised against a live database.
5. Mount authenticated HTTP endpoints and connect the frontend. Avoid browser storage for owner records. Until all checks pass, retain the clearly labeled synthetic preview. See next-stage scope below.

## Current contract

Submissions contain server-generated project UUID, verified submitter UUID, verified lot key, project type (new build, addition, exterior change), title, and an initial submitted stage. The external trusted registry validates ownership/lot assignment because placement may use a separate database. Submitter, lot, project type, title, and creation time are immutable in this initial model. The owner can only resubmit a requested revision or withdraw their own project while allowed; the ACC reviewer controls other transitions. An expected revision prevents stale updates. Incomplete submissions must be resubmitted and reviewed before approval. Incomplete construction requirements and non-compliance can be flagged during construction or final inspection; both require a return to construction and new final inspection, never a direct completion. The Requirements & compliance workspace tracks all unresolved issue states. A physically complete home may be marked Home complete · ACC site requirements outstanding, appearing in both Completed builds and Requirements & compliance. Track landscaping, driveway, or other site items in the synthetic checklist; the secure backend requires the specific reason for the stage transition. Site work must be verified by the ACC before clearance (occupancy documentation alone is not ACC clearance). An earlier ACC clearance may be reopened by an authorized reviewer if outstanding site work is identified. Each transition records actor, from/to stage, reason and timestamp within the same transaction as the changed project. List results are scoped to tenant, and owner reads recheck active lot assignment; an owner only sees their own submissions (not all projects on a shared lot). This first-stage list is paginated before the additional registry check, so it can return a short page. Use a trusted read model with verified assignments for richer reporting.

## Next-stage scope

- Private, versioned, scanned plan uploads with project-level authorization; no general document access automatically conveys project-document access.
- Versioned revisions and decision notes, project histories with separately controlled owner-facing communications, reviewer assignments, deadlines, conditions, inspection checklists, specific deficiencies and corrective-action evidence, due dates, completion records, and notifications.
- Builder directory with verification and publication controls; do not publish unverified recommendations or personal details.
- Live dashboard counts, search/filter and printable reporting, owner intake and reviewer interface.
- Include ACC records and private attachment versions in tenant backup/restore exercises. Test recovery without impacting other HOAs.

No schema has been applied, no role grants changed, no endpoints enabled, no external services called and no production records created by this change.
