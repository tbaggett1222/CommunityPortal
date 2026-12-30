// Server-only. All injected authorization, secrets, quota and storage functions must be
// backed by trusted services, not client assertions. No network route is registered here.
const {buildAdminSupportRequest}=require('./admin-support.cjs')
const { analyze, TASKS, validateInput } = require('./orchestrator.cjs')
const { createRegistry } = require('./registry.cjs')
const { checkModelMetadata, validModelId } = require('./model-availability.cjs')
const catalog = require('../../config/ai-model-catalog.json')

function validateSettings(settings, policy, registry = createRegistry()) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings) ||
      Object.keys(settings).some(k => k !== 'assignments' && k !== 'monthlyBudgetCents') ||
      !Number.isSafeInteger(settings.monthlyBudgetCents) || settings.monthlyBudgetCents < 0 ||
      !Number.isSafeInteger(policy.maxMonthlyBudgetCents) || settings.monthlyBudgetCents > policy.maxMonthlyBudgetCents ||
      !settings.assignments || typeof settings.assignments !== 'object' || Array.isArray(settings.assignments)) throw Error('Invalid tenant AI settings')
  const assignments = Object.create(null)
  for (const [task, routes] of Object.entries(settings.assignments)) {
    if (!Object.hasOwn(TASKS, task) || !Array.isArray(routes) || routes.length < 1 || routes.length > 2) throw Error('Invalid task assignment')
    if (policy.requireIndependentFor?.includes(task) && routes.length !== 2) throw Error('Independent validation required')
    const ids = new Set()
    assignments[task] = routes.map(route => {
      if (!route || Object.keys(route).some(k => !['provider','model','billing'].includes(k)) ||
        typeof route.provider !== 'string' || !Object.hasOwn(registry, route.provider) || ids.has(route.provider) ||
        !Object.hasOwn(policy.providers || {}, route.provider) ||
        typeof route.model !== 'string' || !policy.providers[route.provider].models?.includes(route.model) ||
        !['platform','byok'].includes(route.billing) || !policy.providers[route.provider].billing?.includes(route.billing)) throw Error('Provider/model/billing not approved')
      ids.add(route.provider)
      return { provider: route.provider, model: route.model, billing: route.billing }
    })
  }
  return { monthlyBudgetCents: settings.monthlyBudgetCents, assignments }
}

function createTenantAiService({ authorize, loadPolicy, repositoryForTenant, resolveSecret, reserveBudget, recordUsage, registry = createRegistry(), fetchImpl = fetch }) {
  for (const fn of [authorize, loadPolicy, repositoryForTenant, resolveSecret, reserveBudget, recordUsage]) if (typeof fn !== 'function') throw Error('Missing trusted service')
  async function context(actor, tenantId, action) {
    // authorize MUST check authenticated identity, actual tenant membership, roles and entitlements.
    if (!await authorize({ actor, tenantId, action })) throw Error('Not authorized')
    const policy = await loadPolicy(tenantId)
    if (!policy) throw Error('Missing tenant policy')
    return { policy, repo: await repositoryForTenant(tenantId) }
  }
  return {
    async saveSettings({ actor, tenantId, settings, expectedVersion }) {
      const { policy, repo } = await context(actor, tenantId, 'ai.configure')
      return repo.saveSettings(validateSettings(settings, policy, registry), expectedVersion)
    },
    async getSettings({ actor, tenantId }) {
      const { repo } = await context(actor, tenantId, 'ai.configure')
      return repo.getSettings()
    },
    // Return the trusted tenant allowlist, not the browser's candidate catalog.
    async getModelOptions({ actor, tenantId }) {
      const { policy } = await context(actor, tenantId, 'ai.configure')
      return Object.entries(policy.providers || {}).filter(([provider])=>Object.hasOwn(registry,provider)).flatMap(([provider,rule])=>
        (Array.isArray(rule.models)?rule.models:[]).filter(validModelId).map(model=>{
          const candidate=catalog[provider]?.find?.(row=>row.id===model)
          return {provider,model,label:candidate?.label||model,billing:(rule.billing||[]).filter(b=>b==='platform'||b==='byok')}
        }))
    },
    async checkModelConnection({ actor, tenantId, provider, model, billing }) {
      const { policy } = await context(actor, tenantId, 'ai.configure')
      if(!Object.hasOwn(registry,provider)||!Object.hasOwn(policy.providers||{},provider)||
         !validModelId(model)||!policy.providers[provider].models?.includes(model)||
         !['platform','byok'].includes(billing)||!policy.providers[provider].billing?.includes(billing)) throw Error('Provider/model/billing not approved')
      let apiKey
      try {apiKey=await resolveSecret({tenantId:billing==='byok'?tenantId:null,provider,billing})}
      catch {return {provider,model,billing,status:'credential_unavailable'}}
      const result=await checkModelMetadata({provider,model,apiKey},fetchImpl)
      return {provider,model,billing,...result}
    },
    async run({ actor, tenantId, request, approvedProviders, expectedSettingsVersion }) {
      const { policy, repo } = await context(actor, tenantId, 'ai.run')
      if(request?.task==='administration_support'&&!await authorize({actor,tenantId,action:'support.run'}))throw Error('Not authorized for administration support')
      const input = validateInput(request?.task==='administration_support'?buildAdminSupportRequest(request):request)
      const current = await repo.getSettings()
      if (!current) throw Error('Tenant AI not configured')
      if(expectedSettingsVersion!==undefined && current.version!==expectedSettingsVersion) throw Error('AI configuration changed; start a new review')
      const settings = validateSettings(current.settings, policy, registry)
      const routes = settings.assignments[input.task]
      if (!routes) throw Error('Task is disabled')
      if (!Array.isArray(approvedProviders) || routes.some(r => !approvedProviders.includes(r.provider))) throw Error('Source disclosure not approved')
      // Resolve exactly the specified payer's key, with no fallback. Resolver must enforce tenant isolation.
      const credentials = await Promise.all(routes.map(async r => {
        const apiKey = await resolveSecret({ tenantId: r.billing === 'byok' ? tenantId : null, provider: r.provider, billing: r.billing })
        if (typeof apiKey !== 'string' || !apiKey.trim()) throw Error('Provider credential unavailable')
        return { apiKey, model: r.model }
      }))
      // Atomic quota reservation and conservative cost bounds are the responsibility of the deployed billing service.
      const reservation = await reserveBudget({ tenantId, routes, maxOutputTokens: 8192, inputCharacters: JSON.stringify(input).length, monthlyBudgetCents: settings.monthlyBudgetCents })
      if (!reservation) throw Error('Budget not authorized')
      const adapters = Object.create(null)
      routes.forEach((r,i) => { adapters[r.provider] = payload => registry[r.provider](payload, fetchImpl, credentials[i]) })
      let report
      try {
        report = await analyze(input, { adapters, assignments: { [input.task]: routes.map(r => r.provider) } })
      } finally {
        // Reservations must account for failed/unknown usage too; no silent retries.
        await recordUsage({ tenantId, reservation, routes, reports: (report?.reports || []).map(({provider,model,status,usage}) => ({provider,model,status,usage})) })
      }
      const saved = { ...report, settingsVersion: current.version, routes }
      const id = await repo.appendReport(saved)
      return { id, ...saved }
    },
  }
}
module.exports = { createTenantAiService, validateSettings }
