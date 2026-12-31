# HOA document repository and independent covenant assessment

## Module boundaries
Maintain one private versioned document repository per HOA placement, with references from:
- Governance: CC&Rs, bylaws, amendments, rules, published meeting documents.
- Architectural review: ACC guidelines and building requirements, separate private applications and owner records.
- Finance: invoices, tax records, financial statements, budgets and assessments. Billing and invoicing transactions are separate structured records; attach original files by version reference. Do not treat an invoice as a payment.
- Operations: maintenance, contractor contracts, insurance, inspections and reserve studies.
- Records management: search, category filters, version history, audit, retention, legal holds and access-controlled downloads; separate internal, privileged and owner records.

This increment introduces immutable classification on the existing PDF catalog, category-specific
authorization hooks for non-CC&R intake, and a separate single-CC&R case review service.
No document is made resident-visible by classification. Actual resident publication, attorney read
access and financial access require verified role/entitlement mapping, explicit audience controls,
audit and revocation. No cross-module access is implicit. Each HOA's storage placement must enforce
tenant separation independent of the UI. Keep original files, metadata and backups synchronized.
File types other than PDF, full search, retention, accounting transactions and workflows are later work.

## Individual CC&R assessment
A separate trusted workflow takes exactly one selected, clean, classified, immutable CC&R version.
It produces a source-linked executive summary, extraction of material provisions, internal concerns,
potential gaps, risk details and a distinct regulatory section. It does not compare against missing
documents or replace the published cross-document review. The plan pins the file hash and extracted
page content; verified jurisdiction/legal sources are included in its digest. Have counsel review
all findings. Compliance is not a binary legal determination. Missing/stale sources, tampering,
unknown municipality or incomplete extraction leave that portion unassessed or incomplete.
The case can still provide document-only findings, never definitive regulatory conclusions.

Require verified state, county and applicable municipal mapping and official legal excerpts,
with jurisdiction/citation/effective and verification dates. Never infer current law or provide
a fabricated citation. Federal/special applicability and source completeness remain release gates.
No real provider calls without tenant-specific budget, approved routes and authorization.
A separate draft record is saved; no automatic publication or overwriting a cross-document report.

## Deployment gates
Apply migration 010 after confirming existing 009 catalog was exclusively CC&R.
Deploy real entitlement mappings (documents.read/write and documents.<category-group>.read/write)
before general uploads, isolate scanner and OCR, enable trusted selected-version loader and durable
single-case queue. For single cases use a trusted version resolver, not caller-provided object
keys; use getCleanCovenant(id,version) with explicit selection. Source digest must be rechecked
before approval/publication. Large single files outside the current 1,000 passage/300,000 character
analysis bound fail closed until separately validated batching is added.
The independent review service is not mounted in the current development host; no real HOA data,
malware scanner, AI execution or publication is enabled by this change.

Test: node --test server/ai/single-covenant-review.test.cjs server/ai/jurisdiction-review.test.cjs server/data/document-intake.test.cjs server/data/stored-covenants.test.cjs
