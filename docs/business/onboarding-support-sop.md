# CommunityPortal Onboarding, Customization, and Support SOP (Draft v1)

## 1) Purpose

This SOP defines the repeatable process to onboard HOA clients, configure CommunityPortal for each community, and provide ongoing support/customization without destabilizing the core platform.

## 2) Delivery model

### Standard implementation flow

1. Discovery + intake
2. Tenant setup + baseline configuration
3. Data/content migration
4. Admin training + resident launch
5. Post-launch support and optimization

### Service lanes

- **Configuration lane**: no-code/low-code tenant setup
- **Customization lane**: scoped feature changes
- **Support lane**: operational support, issue triage, user guidance

## 3) Client intake form (required fields)

### Organization profile

- HOA/community name
- contact person(s) and roles
- number of households/lots
- current communication channels used

### Governance context

- current CC&R document set (years/versions)
- active covenant initiative stage (education/draft/vote)
- board review cadence
- expected resident participation model

### Platform scope

- required modules at launch
- desired role types
- board-only content needs
- reporting/dashboard expectations

### Technical + policy

- domain preference
- document upload policy
- retention requirements
- privacy/security constraints

## 4) Onboarding checklist

## A. Pre-kickoff

- [ ] intake form complete
- [ ] source docs collected
- [ ] implementation owner assigned
- [ ] timeline and milestone dates set

## B. Tenant setup

- [ ] tenant created
- [ ] branding configured (logo, name, colors)
- [ ] role model configured (admin/mod/resident variants)
- [ ] module flags set for launch scope

## C. Content/data migration

- [ ] covenant documents loaded and categorized
- [ ] announcement templates prepared
- [ ] initial FAQ and orientation content added
- [ ] baseline dashboard metrics verified

## D. Readiness review

- [ ] admin acceptance walkthrough complete
- [ ] resident experience spot-check complete (desktop/mobile)
- [ ] permissions verified by role
- [ ] backup/sync and restore test complete

## E. Launch

- [ ] launch announcement distributed
- [ ] admin office-hours schedule shared
- [ ] support channels activated

## 5) Customization workflow

### Request intake

- each request logged with:
  - business objective
  - impacted roles/modules
  - urgency
  - desired deadline

### Classification

- **Tier 1**: configuration-only (same week)
- **Tier 2**: minor enhancement (small scoped dev)
- **Tier 3**: custom module/major behavior change

### Approval gates

- impact assessment
- estimate + statement of work (if needed)
- client sign-off before build starts

### Release process

- implement in branch
- validate with test checklist
- deploy to staging for client review
- promote to production after approval

## 6) Support operations

### Support tiers

- **Standard**: business-hours responses
- **Priority**: faster response SLA and proactive check-ins
- **Enterprise**: dedicated success channel + escalation path

### Ticket categories

1. access/permissions
2. content/document issues
3. comments/moderation
4. voting/workflow issues
5. sync/integration issues
6. enhancement requests

### Triage rules

- severity 1: service down or critical data risk
- severity 2: major function blocked for admins/residents
- severity 3: minor defect or UX issue
- severity 4: request/question

### Response playbook

- acknowledge ticket
- classify severity + category
- reproduce or gather context
- resolve/escalate
- confirm with client
- document root cause and prevention

## 7) Knowledge base structure

Create internal + client-facing docs for:

- getting started (admin)
- resident quick start
- role and permissions guide
- managing documents
- moderation and comments
- voting workflow
- sync/export/backup operations
- troubleshooting guide

## 8) Client training plan

### Admin training sessions

1. Admin basics (navigation, announcements, docs)
2. Governance workflow (comments, voting, dashboards)
3. Operational controls (sync, backup, audit practices)

### Resident orientation

- short onboarding video or PDF
- FAQ
- support contact process

## 9) Success metrics per client

- admin activation completion
- resident login and participation rate
- announcement engagement rate
- voting participation rate (if enabled)
- support ticket volume and resolution time

## 10) Escalation and risk management

- legal/policy interpretation requests escalated to client counsel
- data integrity incidents escalated immediately to platform owner
- repeated operational issues trigger remediation review

## 11) Change governance

- maintain a per-client change log
- avoid one-off client patches in shared core when possible
- prefer configurable patterns and feature flags
- schedule recurring release windows for non-urgent changes

## 12) Grok Bot usage in operations

Recommended uses:

- draft onboarding plans and client-specific launch checklists
- draft support replies and KB articles
- prepare scoped customization specs from intake notes
- generate release notes and training collateral

Human-required review:

- contractual/legal commitments
- final policy wording
- high-impact production release approval
