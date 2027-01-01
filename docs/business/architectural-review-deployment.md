# Secure Architectural Review: development foundation

This is an additive, unmounted foundation. The deployed Architectural Review remains in synthetic preview mode. Do not import browser demo records into a tenant's real database.

## Deployment gates

1. Select the verified HOA tenant database through the existing trusted placement registry.
2. Review and run proposed migration `server/data/proposed-migrations/011_architectural_projects.sql` ONLY on an approved development database first. Do not use an owner or BYPASSRLS runtime role. Create narrow role grants for SELECT/INSERT/UPDATE of projects and INSERT of events, with no UPDATE/DELETE/TRUNCATE on event history, no DELETE/TRUNCATE on projects, and no schema ownership. Do not expose DB credentials to browsers.
3. Connect `createArchitecturalService` to verified server sessions. Explicitly grant `acc.submit`, `acc.read_own`, `acc.update_own` only to approved owners with active lot assignment (the trusted registry is the source of lot authority); grant `acc.read_all` and `acc.review` separately to authorized ACC reviewers. Do not grant reviewer access merely because an account can view documents or is an attorney. The service does not itself grant these actions. Revalidate membership and lot assignment and verify mutation origin/CSRF. A reviewer is not automatically allowed to file for a lot.
4. Verify tenant isolation, own-project access, inactive memberships/lot assignments, concurrent submissions, stale updates, audit rollback, and RLS with actual PostgreSQL using only synthetic records in two development HOAs. Confirm transactions roll back when status-event inserts fail. Verify separate tenant placement and point-in-time recovery before real use. Unit tests exercise the repository using a mocked database; the SQL migration and runtime grants have not yet been exercised against a live database.
5. Mount authenticated HTTP endpoints and connect the frontend. Avoid browser storage for owner records. Until all checks pass, retain the clearly labeled synthetic preview. See next-stage scope below.

## Current contract

Submissions contain server-generated project UUID, verified submitter UUID, verified lot key, project type (new build, addition, exterior change), title, and an initial submitted stage. The external trusted registry validates ownership/lot assignment because placement may use a separate database. Submitter, lot, project type, title, and creation time are immutable in this initial model. The owner can only resubmit a requested revision or withdraw their own project while allowed; the ACC reviewer controls other transitions. An expected revision prevents stale updates. Missing application materials are handled by requesting revisions and resubmission, not a separate incomplete status. Non-compliance during construction or final inspection requires corrective work and final inspection; a structurally complete home with outstanding ACC site requirements remains a completed home rather than being classified as incomplete. The Requirements & compliance workspace tracks all unresolved issue states. A physically complete home may be marked Home complete · ACC site requirements outstanding, appearing in both Completed builds and Requirements & compliance. Track landscaping, driveway, or other site items in the synthetic checklist; the secure backend requires the specific reason for the stage transition. Site work must be verified by the ACC before clearance (occupancy documentation alone is not ACC clearance). An earlier ACC clearance may be reopened by an authorized reviewer if outstanding site work is identified. Each transition records actor, from/to stage, reason and timestamp within the same transaction as the changed project. List results are scoped to tenant, and owner reads recheck active lot assignment; an owner only sees their own submissions (not all projects on a shared lot). This first-stage list is paginated before the additional registry check, so it can return a short page. Use a trusted read model with verified assignments for richer reporting.

## Next-stage scope

- Private, versioned, scanned plan uploads with project-level authorization; no general document access automatically conveys project-document access.
- Versioned revisions and decision notes, project histories with separately controlled owner-facing communications, reviewer assignments, deadlines, conditions, inspection checklists, specific deficiencies and corrective-action evidence, due dates, completion records, and notifications.
- Builder directory with verification and publication controls; do not publish unverified recommendations or personal details.
- Live dashboard counts, search/filter and printable reporting, owner intake and reviewer interface.
- Include ACC records and private attachment versions in tenant backup/restore exercises. Test recovery without impacting other HOAs.

No schema has been applied, no role grants changed, no endpoints enabled, no external services called and no production records created by this change.

## Expanded application preview and policy foundation

The ACC page now has distinct New Build Applications and Home Improvements, a dark-green
dashboard, requirements/compliance, completed projects, neutral builder directory, the
existing reference-document library, a printable synthetic report, and administrator-only
ACC configuration. The new preview uses a separate browser key; prior synthetic records
remain untouched and are not imported. Test records use generated IDs and predefined
checklist labels, not real application details or files. Templates are versioned at creation;
later configuration changes do not rewrite existing records. The sample checklist structure
is informed by the supplied HOA reference documents, but no actual HOA files, deadlines,
fees, personal records or builder recommendations are seeded. Actual occupancy, CO recorded,
physical completion and ACC clearance are distinct. Overdue means review required, not an
automatic compliance violation.

Proposed migration 012 adds an append-only tenant-scoped versioned ACC policy table.
The unmounted policy service requires a verified guideline document version, explicit
`acc.policy.configure` and `acc.policy.read` permissions, trusted tenant placement and
optimistic concurrency. No default jurisdiction, rule, timeline or fee is imposed. Runtime
grants must permit only SELECT/INSERT on policy versions. Validate SQL, RLS, access and
concurrent publishing on synthetic tenants before deployment. The policy service is not
connected to the browser preview or existing project repository; project-level policy
pinning, persisted checklists and authorization gates require a follow-on migration and
authenticated implementation.

For actual intake: use the private repository with project-scoped authorization, scanner
quarantine, versioned attachments, and verified lot assignment; do not use the legacy public
reference upload for an owner's application. Enable secure project submissions only after
the preceding gates, audit/recovery verification, and real authenticated UI testing.
Review HOA-specific fees, deadline anchors, extensions, and inspection/occupancy requirements
with each HOA before configuration. AI review remains an optional human-reviewed future
integration with citation and privacy controls; it cannot approve an application.

### Guided synthetic test data

From **Architectural Review → ACC Dashboard → Load sample projects**, an administrator
can generate 22 fictional projects covering every defined stage, including new-build
preliminary/final review, four existing-home improvements, active construction, required
corrective action, final inspection, two physically complete homes with site requirements
open (landscaping within the illustrative deadline; driveway overdue), site verification
and final ACC clearance. Declined and withdrawn applications are included too. All scenarios
use the existing transition/checklist functions, and each has a generated scenario label and
status history. Example deadlines (12 months for landscaping and 3 for driveway) are test-only
and do not modify the saved HOA policy. Dates are relative to the load date. Dashboard groups
can overlap intentionally; completed homes with outstanding requirements appear in both
Completed builds and Requirements & compliance.

Advance a project using the visible action buttons and check required material/inspection
items to satisfy simulated gates. Generated projects persist in the current browser only.
Loading is idempotent and does not reset changes to existing samples or manually created
test records; use **Remove generated samples** (confirmation required) and load again for
a fresh scenario set. No live tenant or owner data is accessed, uploaded or seeded.
