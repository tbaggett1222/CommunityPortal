# AI model catalog and connection diagnostics
The administrator's Modules & AI screen now presents provider-specific model choices, with task-specific defaults. Selecting a different provider resets the model to that provider's recommendation, not the previous provider's ID. A legacy/unlisted ID remains visible in saved drafts but must be replaced with a catalog model when saving. Local validation does not contact providers, verify access, or activate paid AI.
 
## Operator maintenance
The preview catalog lives in `config/ai-model-catalog.json` and is a list of candidates, not an approval or price list. To update models, edit this JSON, retain only supported text models, order complex / routine / extraction recommendations per provider, and run `node scripts/sync-ai-model-catalog.cjs`. This regenerates the embedded data in the standalone and React entry points without altering application logic or the database schema. `--check` verifies synchronization. Review model IDs and capabilities against the provider's official documentation before publication.
 
Reference catalogs reviewed December 29, 2026:
- https://developers.openai.com/api/docs/models
- https://platform.claude.com/docs/en/models/overview
- https://aistudio.google.com/docs/models
- https://docs.grok.com/developers/models
 
## Trusted service integration (not deployed)
`createTenantAiService.getModelOptions` requires trusted `ai.configure` authorization and returns model IDs and billing choices from the tenant's server-side policy. This is independent of the bundled candidate catalog: the platform operator can add models to trusted policy without changing schema or service code. Tenant administrators must not be allowed to self-approve restricted models. Once real endpoints exist, replace the preview catalog with this authenticated response. Use a centrally managed policy store with audit, versioning and rollback; it is not implemented here.
 
`checkModelConnection` requires the same authorization and exact approved provider/model/payer; uses only the selected payer's server-side credential to retrieve model metadata at a fixed provider URL. No generation, HOA documents, or credentials are returned. Status `metadata_visible` confirms the provider returned the exact requested model metadata (for Gemini, it must also list generateContent); it **does not** certify generation, pricing, quotas, available funds, or model accuracy. Names that resolve to a different canonical ID are conservatively unverified. Metadata availability may differ from inference access. Do not auto-enable AI after a check. Return only sanitized status, never raw provider errors.
 
Before connecting to real users: trusted tenant authentication and entitlements, vault and policy store integration, a rate-limited/audited authenticated endpoint, tenant-scoped config persistence, secure transport, spending controls, UI status wiring, mock and synthetic integration tests, and real account verification. AI output always requires human review; legal conclusions and proposed covenants need appropriate professional review. No live calls were made by this change.
 
## Test
```sh
node scripts/sync-ai-model-catalog.cjs --check
node --check app.js
node --test scripts/feature-settings.test.cjs scripts/branding.test.cjs server/ai/tenant-service.test.cjs server/ai/orchestrator.test.cjs
npm ci
npm run build
npm run lint
```
Try a Gemini comparison route (Carbon should be selected by recommendation), switch provider, select the alternate model, test hybrid payer selection, validate, save and refresh. Check legacy IDs and mobile screen widths. Full build, lint, live browser and service integration remain outstanding.
