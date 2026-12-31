# CC&R executive summaries (change request #81)

## Administration / operations
1. Upload each current covenant record into the secure review workflow. Confirm complete extraction and the correct HOA.
2. In Administration Center → Document tools → Automated covenant review, approve configured providers, run the source-backed review, and refresh the job.
3. Open **Review document analyses**. Check each draft executive summary against its cited pages and the detailed observations, limitations and any independent-provider differences. If the summary is unavailable, inspect source/extraction coverage; do not fill it with guesses.
4. Approve publication only after reviewing the findings. Published summaries appear under the corresponding CC&R heading even when details are collapsed. The source report generator includes published summaries and page references.
5. Rerun and republish after source additions, replacements or removals. A stale publication cannot supply summaries on the next authenticated retrieval. Older publications without summaries also require a new review/publication.
 
## Implementation and limits
Each overview is a 100–200-word selection of complete, same-provider, page-linked observation passages from the extraction stage; it does not commission another AI request or claim cross-model consensus. It is not an attorney-reviewed legal opinion or independent jurisdiction assessment. No summary is shown for incomplete or batched reviews, insufficient evidence, or an unmatched document ID. The team must preserve matching IDs between portal upload records and trusted review documents.
 
The secure backend and its trusted source ingestion, identity, tenant routing, and publication endpoint must be configured before the legacy public frontend can display real summaries. This change does not configure providers, transmit real documents, modify databases, or promote a deployment. The source report generator is updated; verify the production artifact includes the report feature when building the release.
