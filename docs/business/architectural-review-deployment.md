# Secure Architectural Review: development foundation

This is an additive, unmounted foundation. The deployed Architectural Review remains in synthetic preview mode. Do not import browser demo records into a tenant's real database.

## Deployment gates

1. Select the verified HOA tenant database through the existing trusted placement registry.
2. Review and run proposed migrations 011 (projects), 012 (policies), and 015 (majority approvals) together in an atomic rollout on an empty, approved development ACC database. Never mount or grant project runtime access before all three are verified. Do not use an owner or BYPASSRLS runtime role. Create narrow role grants for SELECT/INSERT/UPDATE of projects and INSERT of events, and SELECT/INSERT of approval rounds and votes, with no UPDATE/DELETE/TRUNCATE on approval or event history, no DELETE/TRUNCATE on projects, and no schema ownership. Do not expose DB credentials to browsers.
3. Connect `createArchitecturalService` to verified server sessions. Explicitly grant `acc.submit`, `acc.read_own`, `acc.update_own` only to approved owners with active lot assignment (the trusted registry is the source of lot authority); grant `acc.read_all` and `acc.review` separately to authorized ACC reviewers. Do not grant reviewer access merely because an account can view documents or is an attorney. The service does not itself grant these actions. Revalidate membership and lot assignment and verify mutation origin/CSRF. A reviewer is not automatically allowed to file for a lot.
4. Verify tenant isolation, own-project access, inactive memberships/lot assignments, concurrent submissions, stale updates, audit rollback, and RLS with actual PostgreSQL using only synthetic records in two development HOAs. Confirm transactions roll back when status-event inserts fail. Verify separate tenant placement and point-in-time recovery before real use. Unit tests exercise the repository using a mocked database; the SQL migration and runtime grants have not yet been exercised against a live database.
5. Mount authenticated HTTP endpoints and connect the frontend. Avoid browser storage for owner records. Until all checks pass, retain the clearly labeled synthetic preview. See next-stage scope below.

## Current contract

Submissions contain server-generated project UUID, verified submitter UUID, verified lot key, project type (new build, addition, exterior change), title, and an initial submitted stage. The external trusted registry validates ownership/lot assignment because placement may use a separate database. Submitter, lot, project type, title, and creation time are immutable in this initial model. The owner can submit final designs, resubmit a requested revision, or withdraw their own project while allowed; the ACC reviewer controls other transitions. New builds must pass preliminary and final review separately; improvements use a shorter path. Design approval never authorizes construction. An expected revision prevents stale updates. Missing application materials are handled by requesting revisions and resubmission, not a separate incomplete status. Non-compliance during construction or final inspection requires corrective work and final inspection; a structurally complete home with outstanding ACC site requirements remains a completed home rather than being classified as incomplete. The Requirements & compliance workspace tracks all unresolved issue states. A physically complete home may be marked Home complete · ACC site requirements outstanding, appearing in both Completed builds and Requirements & compliance. Track landscaping, driveway, or other site items in the synthetic checklist; the secure backend requires the specific reason for the stage transition. Site work must be verified by the ACC before clearance (occupancy documentation alone is not ACC clearance). An earlier ACC clearance may be reopened by an authorized reviewer if outstanding site work is identified. Each transition records actor, from/to stage, reason and timestamp within the same transaction as the changed project. List results are scoped to tenant, and owner reads recheck active lot assignment; an owner only sees their own submissions (not all projects on a shared lot). This first-stage list is paginated before the additional registry check, so it can return a short page. Use a trusted read model with verified assignments for richer reporting.

## Next-stage scope

- Private, versioned, scanned plan uploads with project-level authorization; no general document access automatically conveys project-document access.
- Versioned revisions and decision notes, project histories with separately controlled owner-facing communications, reviewer assignments, deadlines, conditions, inspection checklists, specific deficiencies and corrective-action evidence, due dates, completion records, and notifications.
- Builder directory with verification and publication controls; do not publish unverified recommendations or personal details.
- Live dashboard counts, search/filter and printable reporting, owner intake and reviewer interface.
- Include ACC records and private attachment versions in tenant backup/restore exercises. Test recovery without impacting other HOAs.

No schema has been applied, no role grants changed, no endpoints enabled, no external services called and no production records created by this change.

## Expanded application preview and policy foundation

The ACC page now has distinct New Build Applications and Home Improvements, a light
integrated dashboard, requirements/compliance, completed projects, neutral builder directory, the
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
concurrent publishing on synthetic tenants before deployment. The policy service is not connected to the browser preview. Migration 015 pins projects to an immutable approved policy version and adds majority gates. Persisted checklist evidence and authenticated adapter integration remain required.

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


## Majority approval — proposed persistent contract

For formal approvals use strict majority of the entire active ACC committee,
not the voters in attendance: floor(member count / 2) + 1 (5 members = 3,
4 = 3, 3 = 2). An abstention, rejection or missing vote does not count as
approval. All gates use majority in this first secure foundation; alternate
modes are not implemented. A reviewer must be a current ACC member, not
merely a Board member or HOA administrator.

Preliminary design, final/improvement design, construction authorization, and
final ACC clearance each require an independent immutable vote round. Routine
workflow changes (receipt, review, requests for revisions, inspections, and
construction starts) remain assigned authorized workflow events, not votes.
Decline and revision actions are not automatically inferred from vote counts.
A failed/unreachable approval stays blocked; a reviewer can request revision
or withdraw as allowed by the workflow. Three of five approvals unlock the
separate authorized advance action; they do not issue a permit automatically.

A round is bound to tenant, project, current project revision, policy version,
target stage, verified evidence digest and a full committee snapshot. A voter
may record one immutable decision for the round. Every vote and advancement
rechecks current roster, reviewer capability and the evidence digest; changed
roster or evidence requires a new review/revision rather than counting old
votes. This implementation uses trusted server adapters for those checks; the
adapters are not yet connected and cannot be supplied by the browser.
The database trigger independently enforces snapshot membership and majority,
not external identity or evidence authenticity. Current roster changes in a
separate registry require further real integration/concurrency testing.

The configured majority rule is included in the approved policy record.
Keep prior policy versions, approval decisions, reasons and timestamps. No
real data or approval route is enabled; the public synthetic dashboard is
unchanged. Prior migration numbers 011 and 012 have not been deployed on the
development ACC database; never use these replacements on deployed data
without a reviewed migration plan.

### Acceptance testing before activation

Run `node --test server/data/architectural-{projects,approvals,policy}.test.cjs`
in a shell that supports brace expansion. These tests mock persistence.
On an isolated PostgreSQL development database, apply all migrations in one
transaction, provision a synthetic five-person committee and scoped writer,
test two-of-five denial, three-of-five success, duplicate and out-of-roster
votes, stale project revision, changed evidence/roster, cross-tenant RLS,
immutability, concurrent votes and rollback. Verify a new round for each gate.
Do not grant access to records, connect the owner UI or enable any real
submission until live tests and the document evidence adapter are complete.
Signatures, owner-facing notifications, actual occupancy and permit dates,
fee receipt tracking and inspection/extension records remain separate work.
