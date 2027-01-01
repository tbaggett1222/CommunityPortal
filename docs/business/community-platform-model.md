# CommunityPortal — modular governance and community management baseline

CommunityPortal is a general HOA platform, not a single covenant-unification
campaign. Default: single governing CC&R, assessment and risk view available,
comparison and consolidation off, general community engagement available.
Multiple governing instruments do not automatically imply consolidation; an
administrator must confirm scope and explicitly opt in. Comparison requires two
distinct governing records, not two versions of the same instrument.

## Admin and navigation
Administration Center > Modules & AI > Governance configuration. In the current
static preview, configuration is browser-local only. No backend authority or
cross-device sharing is implied. Existing module keys and stored data remain
compatible. A legacy STR/unified CC&R preference campaign is disabled by default
and can be explicitly resumed using the legacy switch with Voting enabled.
No votes, documents, user records or branding settings are deleted; legacy results
stay in their original ledger and are not imported into general ballots. Existing
admin roster remains accessible. The ordinary overview/dashboard shows neutral
portal counts, not the historic STR campaign. The voting workspace is a separate
module and can open community comments independently of covenant comparison.
The secure governance policy foundation is not mounted and requires a versioned
tenant settings repository and trusted governing-document selector.

## Delivery gates
1. Development preview: independent toggles, neutral dashboard, role-filtered
   navigation and explicitly labeled legacy survey. No new ballots or AI calls.
2. Persist configurations per HOA in the trusted server with entitlement checks,
   versioning, authenticated administrator and audit trail. Assessments and
   comparisons must be enforced server-side; never trust browser toggles.
   Record which instruments govern which lots, separate amendments/versions,
   and require verified source selection. Finish private document repository,
   malware scanning, OCR and approved AI assessment and citation workflows.
3. Universal initiatives: tenant-scoped initiative ID, title, issue, description,
   owner, lifecycle (draft, review, feedback, ballot, closed, archived), supporting
   document versions, versioned proposals, review notes, reporting and audit.
   Examples: security, property values, rental policy, amenities, architectural
   rules, maintenance and covenant modernization. Admin creates and publishes;
   residents provide feedback; assigned attorneys have scoped read/review access.
4. Independent surveys and ballots: distinguish non-binding opinion surveys
   from formal votes. Each ballot has its own initiative ID, question, options,
   eligible-lot snapshot, voting weights/thresholds, opening/closing window,
   version, status and result visibility rules. Require explicit approval for
   formal ballots. No fixed threshold or STR options inherited. Enforce verified
   ownership/primary vote entitlement, transactional uniqueness per ballot + lot,
   audited changes, closing/finalization and tenant isolation. Preserve legacy
   campaign votes separately; no automatic data conversion. No certification
   or legal conclusion from AI. Test cross-tenant and concurrent writes.
5. Connect dashboard, initiative-specific feedback, communications and reports to
   actual authorized tenant records. Do not expose results before release policy
   permits. Include document analysis for single or multiple governing documents
   with source citations and jurisdiction selection; attorney review of legal
   conclusions. Update Operations/User Guides before enabling production features.
6. Architecture, Finance & Billing, Maintenance & Operations are optional future
   modules over the same secure tenant repository. Test backup and recovery of
   records, documents, settings, initiatives, ballots and audits per HOA.

No production database migration or provider calls are performed in this increment.


## Optional Covenant Unification workspace (Falling Waters workflow)
When the HOA administrator confirms multiple governing instruments and enables
comparison plus Covenant Unification, a separate home tile and sidebar section
appear (at least two distinct uploaded records are required in the preview).
The workspace includes a record inventory, preliminary cross-document findings,
side-by-side comparison, risks of inaction, community engagement, and an
observable-state roadmap. Show the STR issue only when explicitly selected; this
does not activate the separately controlled legacy preference survey. The
general community dashboard remains neutral even when that survey is enabled.
The displayed count of contacted lots and registered accounts is community-wide;
legacy responses, if enabled, are separate from any formal adoption ballot.
Updates reflect current portal state and the reported shared refresh status;
no secure campaign-specific tracking, adopted draft, formal ballot or attorney
approval is implied. Production requires versioned tenant configuration, scoped
campaign progress and engagement, secure shared data, and controlled ballot
publication; the preview does not write or migrate database records.
