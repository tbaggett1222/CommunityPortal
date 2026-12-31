# Covenant comparison, risk assessment and report generation

Status: proposed UI change on an isolated feature branch; build and browser verification required before release.

## Comparison
Open **Side-by-side comparison**. The table keeps its provision column and headers visible while scrolling. Choose **Select documents to display** to compare any subset, or **Show all**; **First three** is offered for larger sets. Choose **By provision** for a stacked, responsive view. All-document preliminary signals and recommendations are explicitly marked as keyword-based, not legal findings. Published review findings are kept separate with source evidence.

## Risk assessment
**Not assessed** means a source-supported approved assessment has not been retrieved for the domain. Check the assessment status banner. If the review service is not configured or unreachable, contact the platform operator. Once the secure service is operational, an authorized administrator uploads source documents, approves disclosure to configured providers, runs review in Admin Tools, checks findings and evidence, and approves publication. Never infer that missing assessments mean low risk. Do not claim legal conclusions from keyword previews.

## Report generation
From comparison or risk of inaction, select **Generate report**. The downloaded HTML report contains all uploaded-document comparison columns (not just selected ones), preliminary reasons and recommendations, published findings/evidence if retrieved, risk coverage and generation timestamp. Open it locally and use the browser print dialog to save as PDF. No new AI call is made; unpublished drafts are excluded. Handle the report according to the HOA's document privacy rules. No resident records or raw credentials are included by the report generator.

## Release verification
Run `node --test src/covenant-report.test.mjs`, build and lint. Verify 1, 3, 4 and 6 documents on desktop and mobile, arbitrary selection, all-document report, no published review, published review and unavailable service, keyboard scrolling, malicious text escaping and print layout. Confirm the generated deployment bundle is refreshed; do not merge or deploy until checks pass. Update the role-specific guides and approved AI support knowledge at release.