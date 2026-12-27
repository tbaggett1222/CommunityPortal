# CommunityPortal Platform Specification

## 1) Product objective

CommunityPortal is a multi-community platform for HOA CC&R communication, resident education, structured feedback, and eventual covenant unification support.  
This specification defines how to turn the current CommunityPortal framework into a repeatable SaaS-style offering that can onboard many HOA clients without forking code.

## 2) Core product outcomes

1. **Communication clarity**: one source of truth for announcements, documents, updates, and status.
2. **Education transparency**: side-by-side covenant comparison and guided explanations.
3. **Participation structure**: role-based comments, voting workflows, and dashboard reporting.
4. **Operational repeatability**: configurable tenant setup, standardized onboarding, and controlled customization.

## 3) Multi-tenant architecture

### Tenant model

- `tenant` = one HOA community account
- each tenant has:
  - branding settings (name, logo, colors)
  - feature flags (enabled modules)
  - data partitions (announcements, docs, comments, votes, users)
  - admin policies (roles, moderation rules)

### Data isolation

- All rows include `tenant_id`.
- API access always scoped by authenticated tenant context.
- No cross-tenant reads/writes allowed outside super-admin tooling.

### Deployment model (recommended)

- **Single codebase**, **shared runtime**, tenant-scoped data
- environment-specific configs for:
  - dev
  - staging
  - production
- per-tenant domains/subdomains later (optional):
  - `community-a.yourplatform.com`
  - or custom domain mapping

## 4) Role and permission framework

### Roles

- **Super Admin** (platform operator)
- **HOA Admin** (board/staff for one tenant)
- **Moderator** (content moderation without full admin)
- **Resident Primary** (vote + comment + read)
- **Resident Comment-only** (comment + read)
- **Read-only Resident** (read)

### Permission matrix (baseline)

- Announcements:
  - create/edit/delete: HOA Admin, Moderator (configurable)
  - publish board-only notices: HOA Admin
- Documents:
  - upload/link/manage: HOA Admin
  - read: all residents
- Comments:
  - create: resident roles
  - moderate/delete/pin: Moderator, HOA Admin
- Voting:
  - cast vote: Resident Primary
  - view tallies: all residents (tenant setting configurable)
- Settings/sync:
  - tenant config: HOA Admin
  - platform config: Super Admin

## 5) Product modules

1. **Overview module**
   - key stats, current phase, participation snapshot
2. **Announcements module**
   - resident-wide or board-only notices
3. **Documents module**
   - covenant library, links/files, status labels
4. **Comparison module**
   - side-by-side section comparison and guidance notes
5. **Proposed unified CC&R module**
   - staged draft with versioning and rationale
6. **Risk module**
   - consequences of inaction and unresolved inconsistencies
7. **Voting module**
   - resident vote capture, thresholds, role-based limits
8. **Comments module**
   - structured feedback by topic/stance/concern
9. **Dashboard module**
   - participation and governance metrics
10. **Admin tools module**
   - roster controls, sync tools, moderation actions, audit views

## 6) Data model (platform-level baseline)

Minimum entities:

- `tenants`
- `users`
- `user_roles`
- `announcements`
- `documents`
- `comments`
- `votes`
- `vote_ledger`
- `settings`
- `audit_events`
- `sync_snapshots`

Audit every privileged action:

- who changed what
- old/new values where practical
- timestamp
- tenant scope

## 7) Integration + sync pattern

Use the existing frontend/backend sync pattern as transitional architecture:

- frontend local state + backend sync/export
- modes: `replace`, `merge`, `missing`

Then migrate toward authoritative backend persistence:

1. read-through API queries
2. write-through mutation endpoints
3. background snapshot backups

## 8) Client configuration system

Per-tenant settings:

- branding
- enabled modules
- vote threshold policy
- comment moderation policy
- visibility policy (board-only content)
- legal disclaimer text

Feature flags:

- `module_comparison`
- `module_voting`
- `module_dashboard`
- `advanced_moderation`
- `file_uploads`

## 9) Security and compliance baseline

- authentication required for all non-public routes
- role/tenant checks in API middleware
- encrypted transport (HTTPS)
- secure secret management
- backup + restore tested procedures
- incident logging and audit access for operators

## 10) Product tiers (example)

- **Starter HOA**
  - announcements, docs, comments, basic dashboard
- **Governance Pro**
  - comparison module, voting workflows, advanced admin controls
- **Enterprise HOA**
  - custom branding/domain, integrations, advanced support SLA

## 11) Delivery roadmap

### Phase 1 (now)

- finalize framework parity with covenant platform baseline
- harden tenant-aware data model
- implement login/role lifecycle

### Phase 2

- move from file-backed sync to DB-backed tenant persistence
- add tenant admin setup wizard
- add audit event views

### Phase 3

- white-label automation and billing hooks
- client analytics and reporting exports
- partner implementation toolkit

## 12) Definition of done (v1 commercial launch)

- tenant-scoped authentication + authorization complete
- core modules stable across mobile + desktop
- admin onboarding flow documented
- backup/restore and audit trails validated
- public marketing site + sales collateral complete
- support SOP live with triage workflows
