# Automatic covenant intelligence (development foundation)

One private document library and the same verified PDF/OCR extraction and budget-controlled AI service support two independent workflows:

- Individual assessment: one immutable clean CC&R version, automatic reconciliation when an authorized HOA administrator has explicitly enabled the policy and approved providers. The queue records the version, SHA-256, consent actor/version and AI settings version, and atomically completes with a private source-linked draft. It covers executive summary, section table, concerns, gaps, risk and separately verified jurisdiction evidence. Missing legal evidence is unassessed, not a legal conclusion.
- Covenant unification: the existing explicit selection of 2–10 documents, its own comparison jobs, risk results, approvals and publication. Neither an automatic individual assessment nor policy change modifies that selection or any comparison result. A single-document finding must never masquerade as evidence of a cross-document conflict.

The two workflows use the same tenant budget service and original PDF records. Individual and comparison prompts differ; this change does not cache extraction or reuse prior AI reports across modes. In particular, it does not replace comparison's independent evidence validation with a single-document summary.

## Deployment contract

1. Proposed migration 016 requires the private document catalog and categories (009/010). No policy, role grants, schedule or paid execution is enabled by migration.
2. Mount the consent service only behind verified administrator session and mutation controls. No automatic policy exists by default. Grant trusted server roles only, never browser roles. Policy is a separate, versioned setting and cannot change the unification flag.
3. Configure the existing secure storage, real scanner, OCR, tenant placement, authorization, budget and provider secret adapters. Supply the verified jurisdiction loader scoped to each instrument/version. No legal text is assumed verified merely because a provider returns it.
4. A trusted worker enumerating approved tenant placements periodically calls reconcile and processNext. Reconciliation discovers both newly scanned and previously uploaded clean private CC&Rs; it never sends non-CC&R records or quarantined bytes to providers. Concurrent reconciliation is idempotent via unique version scope. Only one single job per tenant runs; comparison keeps its own queue and must use the same atomic budget reservation service. No automatic retries of ambiguous paid jobs.
5. A protected administrator status/read service and separate single-document approval/publication endpoint must still be built. A private draft alone is not a published finding. Only publish when the exact document version, verified jurisdiction inputs and required approvals are current. Do not expose a draft through the existing comparison publication endpoint.
6. Explicit rerun/recovery (including after consent/settings changes or an interrupted worker) requires a later authorized retry design. The automatic version-level unique key intentionally prevents silent reruns. An upload that exists only in browser-local preview storage is not in the private catalog; it requires a secure import before reconciliation can find it.

## Release gate

Node tests use synthetic fixture documents, mocked providers, and mock SQL responses; no real HOA data, provider calls, database grants or live migrations. Before activation validate SQL/RLS using a separate development database and restricted roles, real scanner/OCR, scheduler recovery, concurrent quota reservations across both modes, approved jurisdiction source loading, status/auth endpoints and human publication. Existing comparison and ACC UI remain unchanged.
