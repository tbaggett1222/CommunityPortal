# AI orchestration — first implementation

This is an operator-only, server-side foundation, not a live homeowner feature. The existing GitHub Pages deployment, sync routes, database, authentication and UI remain unchanged. No API keys or actual HOA documents belong in the repo. The current sync server is not suitable as an authorization boundary; do not expose paid AI requests through it until authoritative server-side authentication, tenant isolation, rate limiting, billing quotas and audit logging are implemented and tested.

## Configuration

Use Node 22+ on a trusted computer/server. Set OPENAI_API_KEY, OPENAI_MODEL, ANTHROPIC_API_KEY and ANTHROPIC_MODEL in its secret environment using approved current model IDs. Do not put keys in the frontend, GitHub Pages, source files, or commits. Provider access and usage are billed separately under the relevant provider plans. No external requests happen unless the CLI is explicitly invoked, and there are at most two requests per run, without automatic retry or fallback. Output budget is bounded but input token costs vary.

Assignments are server-owned. Defaults are in server/ai/orchestrator.cjs; operators can override via PORTAL_AI_ASSIGNMENTS (JSON object mapping task to an array of one or two distinct provider IDs). OpenAI, Claude, Gemini and Grok adapters are now implemented. Set GEMINI_API_KEY, GEMINI_MODEL, XAI_API_KEY and XAI_MODEL only when selecting those providers for the operator CLI. All four are mock-tested; live API compatibility is not yet verified. The registry supports code-reviewed future adapters. Example: {"comparison":["claude","openai"],"homeowner_question":["openai"]}.

## Inputs and workflow

Extract and verify original document text offline. Provide distinct source passage IDs, original document name, article/section, 1-based page and text. Synthetic example input JSON:

```json
{
  "task": "comparison",
  "sources": [
    {"id":"a-1","document":"Example A","section":"Article I","page":1,"text":"Fences must be wooden."},
    {"id":"b-1","document":"Example B","section":"Article II","page":2,"text":"Fences may be metal."}
  ]
}
```

Tasks: extraction, comparison, conflicts, missing_provisions, consolidation, risk_review, legal_research (provided authoritative legal source texts only, no live legal research), homeowner_question (requires question), communications. Every task works on the provided text, not the existing UI or a resident roster. Input may be incomplete; results cannot establish an omission with certainty. Split larger inputs into labeled batches and perform cross-batch review for conflicts. Never send homeowner rosters, ballots, personal data, privileged or confidential material without authorization and appropriate provider terms. The two-model workflow sends the same selected source text to both providers.

Save input and output outside the repository in access-controlled storage. After confirming authority to share the source data and accepting API charges:

```sh
node server/ai/run.cjs /secure/input.json /secure/new-report.json --send-to-providers
node --test server/ai/orchestrator.test.cjs
```

The CLI refuses to overwrite an existing report. Keep local reports secure; they contain original text excerpts. Failed provider results are marked incomplete; manually investigate credentials/model availability without logging documents. Exact quote validation detects fabricated/mismatched passages, not faulty interpretations. Topic grouping is a review aid, not proof of agreement. No result is approved legal text or an authoritative legal determination. Qualified counsel must verify source completeness, legal interpretation, drafting and legal adoption requirements.

## Next phase

1. Verify live API requests with synthetic, nonconfidential material and configured accounts.
2. Benchmark against attorney-validated expected findings from actual recorded covenants and amendments.
3. Establish authenticated tenant-scoped persistence, immutable analysis version lineage, access control, audit and budget limits.
4. Add super-admin-only configuration UI and authenticated job endpoints; do not expose API keys.
5. Validate all four provider adapters and evaluate accuracy and costs before activating any new provider.
6. Integrate reviewed results with the existing comparison, risk and proposed CC&R modules without replacing existing content or changing the established schema without approval.

## Hybrid billing and database portability (second phase)

The new server-only tenant service validates provider/model/billing selections against a platform-owned entitlement policy, supports separate managed and BYOK secrets per task, requires explicit source disclosure approval for every selected provider, rejects missing customer credentials without fallback, reserves budget and records usage through trusted service interfaces. The actual identity provider, authorization checks, encrypted vault, atomic quota ledger and billing settlement implementations are still required before enabling it. Do not pass user-asserted roles, tenant IDs or policy objects directly into these interfaces. Store no raw keys in settings. Real costs may include failed requests: the ledger must reserve and reconcile conservatively. Provider results retain requested route, model, settings version and source digest; independent reports are never automatically approved.

A PostgreSQL-compatible repository and trusted placement router now support shared, dedicated or customer-managed pools through injection. No network connections are configured, no schema migration has run, and the existing sync server is unchanged. The proposed additive SQL lives at server/data/proposed-migrations/001_ai_settings_and_reports.sql. Review before applying, create non-owner least-privilege backend roles, test RLS with real PostgreSQL, grants, tenant isolation, optimistic concurrency, backups, disaster recovery, and migration rollback. Custom session settings are not an authorization boundary against untrusted SQL clients. Never expose a SQL connection directly to residents. Do not apply the migration until the owner approves it and a backup is verified.

Database migration between hosting providers needs controlled export/import, record count and checksum verification, dependency/extension compatibility, encryption, audit, maintenance window and rollback. No automatic switching or migration. Real customer-owned database access requires separately approved network/security/credential setup.

All operator configuration remains off the production site. The existing UI has no new AI controls yet.
