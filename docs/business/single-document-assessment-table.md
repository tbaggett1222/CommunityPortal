# Single CC&R section assessment

The **Covenant assessment & risks** workspace is independent of the Covenant
Unification and comparison features. With no connected review it presents a
15-topic review checklist in the same general table format, with no invented
section references, summaries, risk ratings or recommendations. These are
review categories, not sections extracted from a document. The existing
CC&R Documents navigation remains available.

The single-document workflow produces a draft section table from the selected
CC&R's verified extracted page manifest. Consecutive pages with the same
source-provided section label are grouped. If a reliable section label is
unavailable a page is shown instead; a page can contain multiple sections, so
this is not proof of exhaustive article-level extraction. The table retains
each independent provider's observations, concerns, risk details and exact
verified evidence. Missing observations and ambiguous severity remain
unassessed/unknown; unassigned uncertainties are separate. Legal results
remain in the independent jurisdiction review, not misrepresented as findings
about a private covenant.

The projection is a draft only, produced without new AI requests. The secure
review endpoint, attachment intake, administrator review/publication, selected
document and revision binding, resident read permissions, report generation
and authenticated frontend data binding must be implemented before any
actual section summaries are displayed. Never reuse a cross-document review
as a single-document assessment. Do not enable actual AI use, send documents
to providers, or publish findings until existing permissions and budget gates
are verified. The public table does not read storage or send network requests.

Tests:
```
node --test server/ai/single-covenant-review.test.cjs server/ai/single-section-table.test.cjs scripts/single-assessment.test.cjs
```
Visual check after preview deploy: open Governance & CC&Rs > Covenant
assessment & risks; verify the table appears, scrolls on narrow screens,
contains no fabricated values, and disappears on navigation to another page.
With no published source, all rows must remain unassessed.
