# Automated large-corpus covenant review

## Behavior

The existing tenant covenant worker automatically selects:
- **Full corpus**: original review behavior if the extracted corpus fits 1,000 passages and 300,000 characters.
- **Batched evidence**: larger corpora route to a bounded evidence-discovery process. Each batch is analyzed for both covenant provisions and risk topics via the existing configured providers. The original document title and page number are retained. Very long pages are split with a 1,000-character overlap.

After all scan stages succeed and cover the required topics, the worker collects exact cited source quotations, adds up to 750 characters of surrounding source context on both sides, merges overlapping windows, and runs comparison, conflicts, missing-provision uncertainty and risk review on that selected source text. Model summaries themselves are not fed into synthesis. If a source quote is invalid, a document is not represented in the selected evidence, a stage fails, or the selected evidence will not fit the request cap, synthesis stops instead of silently dropping evidence.

Partial-scope provider instructions forbid document-wide absence, definitive alignment, and low-risk claims. Structured omission and low-severity assertions are rejected in partial scopes. This is not a guarantee the model understands every clause. The projected aggregate risk rating remains unknown for batched drafts. All batch and synthesis results are retained for an administrator's evidence review; the projected document summaries include per-document batch findings and the comparison/risk views use final synthesis when available. Batch progress metadata is exposed in the server projection; a dedicated live admin progress interface is not included.

**Batched evidence is not equivalent to an exhaustive full-corpus review.** Even if all scan and synthesis stages succeed, a batched result remains incomplete for publication, with an explicit evidence-review reason. A separate verified review and approval gate must be implemented before publishing batched results. Existing full-corpus publication behavior is unchanged.

## Bounds and cost

- Up to 48 document batches, each up to 100,000 characters and 200 passages. Pages above 60,000 characters are split with overlap.
- Two scan tasks per batch, four conditional synthesis tasks. Maximum 100 task invocations / 200 provider requests if two providers are configured per task. Actual counts vary by document and routes. These are safety limits, not verified provider context limits or capacity estimates.
- Maximum 10 million extracted characters before planning, and the 48-batch bound can be more restrictive. Selected evidence must fit 300,000 characters / 1,000 passages.
- All downstream task routes, approved provider disclosure and positive monthly budget are preflighted. Existing trusted tenant service checks settings version and reserves budget for each call. An overall job-cost estimation/approval UI, durable checkpoints, cancellation, and recovery remain deployment work. No automatic fallback to another provider.
- An evidence batch may contain legally insufficient context; the review must not infer omission or absence from that batch. OCR quality and citation selection need real document validation.

## Verification

From repository root:
```sh
node --test server/ai/*.test.cjs server/data/stored-covenants.test.cjs
```

Tests cover a synthetic 330-page / 330,000-character corpus, a corpus over 1,000 passages, overlapping large-page splits, original source citation verification, missing document evidence, failure handling, partial input controls, provider-route preflight and publication blocking. No actual providers were called.

The existing operator-only runner defaults to dry-run and now reports batch scan stages, conditional synthesis tasks and the upper bound of configured provider calls. It remains subject to its local source JSON file limit. Do not run confidential data through CI.

## Deployment gates

No changes to hosting, schemas, secure credentials, public UI or upload APIs. Connect the actual private catalog/object store, OCR worker, authenticated tenant queue and database first. Validate provider context budgets, end-to-end cost, latency, extraction recall, comparison coverage and risk findings against the authorized Falling Waters PDFs; use its original analysis only as an independent benchmark. Add explicit evidence-review/publish controls for batched results and rerun real multi-HOA isolation tests before release.
