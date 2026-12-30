// Server-side support settings, separate from covenant AI. No HTTP listener.
// All dependencies are trusted, tenant-scoped services. Never use browser flags.
const { analyze } = require('./orchestrator.cjs')
const { buildAdminSupportRequest } = require('./admin-support.cjs')
const { createRegistry } = require('./registry.cjs')
const { checkModelMetadata, validModelId } = require('./model-availability.cjs')
const topics = require('../../config/admin-support-topics.json')
const defaultSettings = Object.freeze({ mode: 'standard', provider: null, model: null, monthlyBudgetCents: 0 })
const tokenLimit = 2048
const validVersion = v => Number.isSafeInteger(v) && v >= 0
const fields = ['mode','provider','model','monthlyBudgetCents']
function validateSupportSettings(settings, policy, registry = createRegistry()) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings) ||
      Object.keys(settings).length !== fields.length || fields.some(k => !Object.hasOwn(settings,k)) ||
      !['standard','byok','platform'].includes(settings.mode) || !Number.isSafeInteger(settings.monthlyBudgetCents) ||
      settings.monthlyBudgetCents < 0) throw Error('Invalid support settings')
  if (settings.mode === 'standard') {
    if (settings.provider !== null || settings.model !== null || settings.monthlyBudgetCents !== 0) throw Error('Standard support has no paid route')
    return {...defaultSettings}
  }
  const {mode,provider,model,monthlyBudgetCents} = settings
  if (!Number.isSafeInteger(policy?.supportMaxMonthlyBudgetCents) || monthlyBudgetCents < 1 ||
      monthlyBudgetCents > policy.supportMaxMonthlyBudgetCents ||
      typeof provider !== 'string' || !Object.hasOwn(registry,provider) ||
      !Object.hasOwn(policy.supportProviders || {},provider) || !validModelId(model) ||
      !policy.supportProviders[provider].models?.includes(model) ||
      !policy.supportProviders[provider].billing?.includes(mode)) throw Error('Support provider, model, payer or budget not approved')
  return {mode,provider,model,monthlyBudgetCents}
}
function createSupportModule({authorize,loadPolicy,repositoryForTenant,secretStore,reserveBudget,recordUsage,registry=createRegistry(),fetchImpl=fetch}) {
  if ([authorize,loadPolicy,repositoryForTenant,reserveBudget,recordUsage,secretStore?.put,secretStore?.resolve,secretStore?.remove].some(f=>typeof f!=='function')) throw Error('Trusted support dependencies required')
  async function context(actor,tenantId,action) {
    if (!await authorize({actor,tenantId,action})) throw Error('Not authorized')
    const policy=await loadPolicy(tenantId)
    if (!policy) throw Error('Support policy unavailable')
    const repo=await repositoryForTenant(tenantId)
    if (!repo) throw Error('Support repository unavailable')
    return {policy,repo}
  }
  async function current(repo,policy) {
    const row=await repo.getSettings()
    if (!row) return {version:0,settings:{...defaultSettings}}
    if (!validVersion(row.version)) throw Error('Invalid support settings version')
    return {version:row.version,settings:validateSupportSettings(row.settings,policy,registry)}
  }
  const scope=(tenantId,settings)=>({purpose:'administration_support',tenantId:settings.mode==='byok'?tenantId:null,provider:settings.provider,billing:settings.mode})
  function paidRoute(settings){
    if(settings.mode==='standard')throw Error('Live support is disabled')
    return {provider:settings.provider,model:settings.model,billing:settings.mode}
  }
  async function keyFor(tenantId,settings){
    // Resolve only the selected payer and purpose. Never fall back to another tenant or platform key.
    let key
    try{key=await secretStore.resolve(scope(tenantId,settings))}catch{throw Error('Support credential unavailable')}
    if(typeof key!=='string'||!key.trim())throw Error('Support credential unavailable')
    return key
  }
  return {
    async getConfig({actor,tenantId}){
      const {policy,repo}=await context(actor,tenantId,'support.configure')
      const config=await current(repo,policy)
      const options=Object.entries(policy.supportProviders||{}).filter(([p])=>Object.hasOwn(registry,p)).flatMap(([provider,rule])=>
        (Array.isArray(rule.models)?rule.models:[]).filter(validModelId).map(model=>({provider,model,billing:['byok','platform'].filter(b=>rule.billing?.includes(b))})).filter(row=>row.billing.length))
      return {...config,options,maxMonthlyBudgetCents:policy.supportMaxMonthlyBudgetCents||0}
    },
    async saveConfig({actor,tenantId,settings,expectedVersion}){
      const {policy,repo}=await context(actor,tenantId,'support.configure')
      if(!validVersion(expectedVersion))throw Error('Expected version required')
      const safe=validateSupportSettings(settings,policy,registry)
      // Repository must atomically compare-and-swap, including initial version 0.
      const version=await repo.saveSettings(safe,expectedVersion)
      if(!validVersion(version)||version!==expectedVersion+1)throw Error('Support settings conflict')
      return {version,settings:safe}
    },
    async getGuide({actor,tenantId,topic}){
      await context(actor,tenantId,'support.read')
      const input=buildAdminSupportRequest({task:'administration_support',topic})
      return {topic,title:topics[topic].title,steps:input.sources.map(s=>s.text),generatedByAI:false}
    },
    async replaceCredential({actor,tenantId,provider,apiKey}){
      const {policy}=await context(actor,tenantId,'support.configure')
      if(typeof provider!=='string'||!Object.hasOwn(registry,provider)||!Object.hasOwn(policy.supportProviders||{},provider)||
        !policy.supportProviders[provider].billing?.includes('byok')||
        typeof apiKey!=='string'||apiKey.length<16||apiKey.length>4096||/[^\x21-\x7e]/.test(apiKey))throw Error('Invalid support credential')
      try{await secretStore.put({purpose:'administration_support',tenantId,provider,billing:'byok'},apiKey)}
      catch{throw Error('Support credential could not be saved')}
      return {provider,status:'saved'}
    },
    async removeCredential({actor,tenantId,provider}){
      await context(actor,tenantId,'support.configure')
      if(typeof provider!=='string'||!Object.hasOwn(registry,provider))throw Error('Invalid support provider')
      try{await secretStore.remove({purpose:'administration_support',tenantId,provider,billing:'byok'})}
      catch{throw Error('Support credential could not be removed')}
      return {provider,status:'removed'}
    },
    async testConnection({actor,tenantId,expectedVersion}){
      const {policy,repo}=await context(actor,tenantId,'support.configure')
      const {version,settings}=await current(repo,policy)
      if(!validVersion(expectedVersion)||version!==expectedVersion)throw Error('Support settings changed')
      const route=paidRoute(settings)
      let apiKey
      try{apiKey=await keyFor(tenantId,settings)}catch{return {...route,status:'credential_unavailable'}}
      return {...route,...await checkModelMetadata({...route,apiKey},fetchImpl)}
    },
    async run({actor,tenantId,topic,approvedProvider,expectedVersion}){
      const {policy,repo}=await context(actor,tenantId,'support.live')
      const {version,settings}=await current(repo,policy)
      if(!validVersion(expectedVersion)||version!==expectedVersion)throw Error('Support settings changed')
      const route=paidRoute(settings)
      if(approvedProvider!==route.provider)throw Error('Provider disclosure not approved')
      const input=buildAdminSupportRequest({task:'administration_support',topic})
      const apiKey=await keyFor(tenantId,settings)
      // Reservation must be atomic, payer-specific and independent of covenant budgets.
      const reservation=await reserveBudget({tenantId,purpose:'administration_support',route,monthlyBudgetCents:settings.monthlyBudgetCents,maxOutputTokens:tokenLimit,inputCharacters:JSON.stringify(input).length})
      if(!reservation)throw Error('Support budget not authorized')
      let report
      try{
        if(!await authorize({actor,tenantId,action:'support.live'}))throw Error('Not authorized')
        report=await analyze(input,{adapters:{[route.provider]:payload=>registry[route.provider](payload,fetchImpl,{apiKey,model:route.model})},assignments:{administration_support:[route.provider]},maxOutputTokens:tokenLimit})
      }finally{
        await recordUsage({tenantId,purpose:'administration_support',reservation,route,report:report?.reports?.map(({provider,model,status,usage})=>({provider,model,status,usage}))||[]})
      }
      const result={...report,topic,route,settingsVersion:version,advisoryOnly:true}
      const id=await repo.appendReport(result)
      return {...result,id}
    }
  }
}
module.exports={createSupportModule,validateSupportSettings,defaultSettings}
