# CommunityPortal documentation center

Status: development baseline, 2026-12-30. These guides apply to the isolated development environment; production procedures are requirements until explicitly verified and released.

| Guide | Audience |
| --- | --- |
| [Platform operations](platform-operations.md) | Platform owner and authorized technical operators |
| [HOA administrator](hoa-administrator.md) | HOA administrators |
| [Resident user](resident-user.md) | Residents and owners |
| [Installation and onboarding](installation-onboarding.md) | Platform operators and prospective HOA administrators |
| [Technical reference](technical-reference.md) | Authorized technical teams |
| [Release checklist and AI support policy](release-checklist.md) | Release owners and support maintainers |
| [Release notes](release-notes.md) | All audiences, filtered by role |

## Documentation rules
- A released feature is documented only after its deployed behavior is verified. Development-only and planned features must be labeled; neither is a production promise.
- Every feature change must update the applicable guide(s) and release notes, or record why documentation is unaffected.
- Exclude passwords, client secrets, tokens, database connection strings, resident data, ballot contents, and private infrastructure logs.
- The planned in-app Help & Documentation Center will expose approved, role-filtered guides and provide contextual search and AI support. Grok is one supported support-provider target, not the source of truth. Automatic synchronization, retrieval, and permission enforcement are not implemented by these files.
