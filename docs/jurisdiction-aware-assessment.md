# Jurisdiction-aware covenant assessment — production acceptance requirements

Version: 2026-12-30. Status: required future capability, not implemented or verified in the current secure review service. Do not use a document-only preview as a state/county legal assessment.

## 1. HOA jurisdiction and scope
An authorized HOA administrator must confirm state, county or counties, applicable city/municipal boundaries or unincorporated status, and relevant special jurisdictions from authoritative records. Support communities spanning boundaries and rules that differ by parcel or recorded declaration. Store the effective assessment date and jurisdiction resolution evidence. Never infer applicable law from a mailing address, user location, HOA name, or arbitrary geolocation. For example, a confirmed Georgia HOA in Gilmer County would use applicable Georgia and Gilmer County authorities plus applicable municipal authorities, not automatically Ellijay city rules. Run the same workflow for all supported jurisdictions without hardcoded legal findings.

### Required Administration Center > Community Settings > Legal jurisdictions

- Country (initial supported legal research scope: United States), state, and **one or more counties**; allow search/selection by verified identifiers, not free-text inference. Support more than one state or county through separate jurisdiction records if the community genuinely spans boundaries.
- Municipal status for each county/parcel group: city/town, unincorporated, or not yet verified. Include municipality and special districts where applicable.
- Optional recorded legal description, parcel group/lot mapping and governing document applicability; avoid collecting full resident addresses or private ownership information unless needed and authorized.
- Administrator confirmation, verification source, effective date and last verified date; preserve versioned/audited changes.
- Display jurisdiction coverage in the settings and reports. If records are incomplete or contradictory, mark affected assessment topics as jurisdiction unverified and block final jurisdiction-aware publication until reviewed.
- Automatically use the confirmed jurisdiction set for official legal-source retrieval. Group findings per applicable jurisdiction with parcel/lot-group scope; never apply one county's rule to all lots merely because the HOA has an office there.
- When a community changes or adds jurisdictions, flag the existing review as stale and require refreshed research and review before republishing.
- Make this part of the new HOA onboarding wizard, editable by authorized HOA administrators with audit history. Do not require a separate county research account. The feature remains planned until implemented and verified.

## 2. Required research inputs and authoritative sources
- All uploaded governing instruments: original declarations, amendments, supplements, recorded annexations, bylaws, rules, architectural standards, adoption/consent evidence and relevant plats or recorded applicability documents. Track version, date, recording reference, page/section and extraction gaps.
- Applicable state legislature's official code and current enactments; official state agencies, courts and regulations where relevant. Determine applicability, effective date, transitional rules, repeals and explicit opt-in/opt-out issues. Do not rely on an AI's memory of a statute or assume a state's common-interest statute automatically applies.
- Official county and applicable municipal codes, county planning/zoning, permitting and licensing materials, adopted ordinances and current amendments. Identify local land-use/STR requirements, zoning, building/fire, nuisance, utilities, septic, environmental or other restrictions where relevant. Distinguish ordinance text from explanatory materials, draft legislation and unofficial summaries.
- Official court decisions or other relevant recorded/public authorities when needed, with jurisdiction and precedential status clearly identified. Legal interpretation and enforcement conclusions require attorney review.
- Record source title, governing authority, citation/section, stable authoritative URL or recording reference, publication/effective dates when available, retrieval date, quoted excerpt within permitted limits, and applicability notes. Do not transmit owner data or protected credentials in research requests.

## 3. Detailed assessment matrix
For EVERY material provision and EACH applicable instrument, preserve the supporting clause and referenced page/section, plain-language interpretation, applicability, differences/conflicts, extraction uncertainty and proposed reconciliation. Cover at minimum:
1. Applicability, recorded chain/title, amendment/consent/recording requirements and authority.
2. Governance, voting thresholds, quorum, proxies, board/committee authority, member rights and notices.
3. Leasing and short-term rentals: covenant restrictions versus government zoning, permits, occupancy, nuisance and related rules.
4. Assessments, budgets, dues increases, special assessments, liens/collections and owner protections.
5. Architecture, property uses, accessory structures, lot restrictions and approvals.
6. Environmental, water, septic, wetlands, wildlife and fire/safety/nuisance provisions where relevant.
7. Duration, renewal, termination, grandfathering and transitional rules.
8. Enforcement, fines, due process, mediation, arbitration, litigation and remedies.
9. Insurance, title/closing, transfer and lender-review considerations; do not predict denials.
10. Other material provisions identified in the documents or verified authorities.

Provide separate fields for recorded covenant text, applicable state authority, applicable county/municipal authority, conflicts/limitations, potential consequences of inaction, suggested reconciliation, confidence/evidence coverage and recommended attorney review. Respect document-specific applicability; a missing clause is not proof of permission or prohibition. Government rules and private covenants are distinct and may both apply; do not assert one supersedes the other without verified authority and qualified review.

## 4. Assessment and report workflow
- Confirm sources and jurisdiction; extract and validate source text; identify OCR, missing pages and ambiguous versions.
- Research approved official sources current to the assessment date. Fetch and verify citation support, checking effective dates and applicability; preserve provenance, including unresolved differences between providers.
- Produce a clause-level comparison for all documents and jurisdiction-by-topic findings, including missing/uncertain/unverified categories.
- Assess potential risk of inaction by domain (impact, evidence, uncertainty, proposed mitigation and priority). Severity cannot be assigned from absence of evidence alone.
- Independent review providers may produce evidence-linked drafts; differences remain visible. A qualified attorney reviews legal conclusions; the authorized HOA administrator explicitly approves publication. Drafts are not resident-visible.
- The detailed report must include executive summary, document inventory, methodology, all-document comparison, separate state/county/municipal sections, provision-by-provision evidence, risk register, proposed remediation/decision list, unresolved questions for counsel, sources with dates/links, version and research date. Export printable PDF and review-friendly report; no private ballots or resident records.

## 5. Security, quality and failure behavior
Legal-source retrieval must use vetted public authoritative sources and bounded network access; prevent SSRF, prompt injection and unsafe redirects. Treat source material as data, not instructions. Apply tenant, role and provider-consent controls; use minimum necessary content. Retain sanitized research provenance. If an authority is inaccessible, outdated or ambiguous, mark that issue unverified and explain what is missing instead of inventing a citation or reaching a legal conclusion. Distinguish verified public requirements, private covenant clauses, interpretation and attorney-reviewed conclusions. Refresh assessment if sources change; never imply that a report is legal advice or guarantees compliance.

## 6. Release gates
- [ ] Confirm jurisdiction and applicable legal sources independently for a test HOA; test an adjacent county/municipal boundary case.
- [ ] Verify every material legal claim directly against the cited current official authority; include section, dates and source link.
- [ ] Test conflicting/overlapping state, county and private provisions, missing sources, OCR gaps, changed laws and provider disagreement.
- [ ] Test four or more declarations, correct per-document evidence and report pagination.
- [ ] Test fail-closed tenant and role access, draft/publication separation, provider consent and source injection resistance.
- [ ] Obtain qualified legal review where legal conclusions are published, administrator approval, and update role-specific guides and the AI knowledge base.
- [ ] Do not mark the jurisdiction assessment complete until these gates pass.

## 7. Optional HOA legal counsel and read-only portal access

- HOA settings should allow authorized administrators to record one or more assigned attorneys (firm, name, professional email, optional phone, specialty, engagement status). No attorney is required for initial onboarding. Recording a contact alone grants no access.
- Introduce a dedicated, invite-only **Legal Counsel (read-only)** role. The HOA administrator explicitly selects the attorney, authorizes access to a specific HOA, and can revoke the grant. Verify identity and active membership server-side on every request. Never authorize by email domain alone. Default to least privilege and time-limited access where practicable.
- Permit reading authorized governing documents and amendments, clause comparison and source citations, jurisdictional research, risk-of-inaction findings, published assessment reports, and explicitly shared draft reports where confidential review is intended. Permit report download only within granted document scope; show privacy notice and track access/download events.
- Do not allow writing/deleting records, editing settings, publishing assessments, contacting residents, casting/changing votes, viewing identifiable ballots or unnecessary resident data, accessing another HOA, seeing infrastructure credentials or inviting other users. The read-only role cannot add recommendations or mark a review complete; future attorney comments/approval would need a separate explicitly authorized permission and workflow.
- Separate privileged attorney-client materials from ordinary HOA content and AI retrieval; require affirmative sharing authorization before sending any private legal materials to an attorney or an AI service. Do not assert that storing content establishes legal privilege.
- Acceptance tests: invite/revoke, expired/invalid session, cross-tenant denial, role-based read scope and download permissions, draft and privileged document restrictions, all mutation endpoints denied, no ballot/credential exposure, audit records, no automatic disclosure. Update guides and support knowledge before release. This capability is planned, not deployed.

## 8. First server-side engine implementation (development candidate)

`server/ai/jurisdiction-review.cjs` provides a private, draft-only assessment service that uses the existing budget-controlled tenant AI legal_research task. It validates a server-loaded verified jurisdiction and authority inventory, maps documents to state/county/municipal scopes, checks dates and exact host allowlists, checks excerpt digests, preserves official citation metadata, and requires verified verbatim evidence from both private covenants and official excerpts for each material non-uncertainty finding. Missing or stale sources, invalid applicability, missing topic coverage, provider disagreement/uncertainty and failed calls must remain explicit; no legal conclusion or publication is authorized by this engine. Tests use fictional jurisdictions and fake AI responses; no real legal research or provider charges occur. The loader must be backed by independent authoritative-source verification, not client claims. No automated legal retrieval, persisted jurisdiction registry, secure job queue, publication/review UI or report integration is deployed yet. Oversized source sets fail closed until a validated batching strategy is implemented.

### Processing and user experience requirements
- On upload, extract text and refresh preliminary keyword comparisons; queue the comprehensive assessment only once the current source set and verified jurisdiction inventory are valid and disclosure/budget approval exists.
- Run comprehensive research/analysis asynchronously with job status: queued, source extraction, jurisdiction/source verification, AI analysis, evidence validation, ready for attorney review, incomplete or failed. Track elapsed time, document/source counts, unresolved items, and sanitized error state. Avoid unsupported ETA promises; measure real durations in testing.
- Refresh when documents, jurisdiction, or verified legal sources change; mark previous assessments stale. Never overwrite approved published findings with unreviewed output. No automatic publication or unapproved model charges.
- Actual document OCR, source research, provider queue/rate limits, source sizes and model routes influence duration. Provide completion notification and ability to leave the page, with retry/cancel controls governed by quota and idempotency.
