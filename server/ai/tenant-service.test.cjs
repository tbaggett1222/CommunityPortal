const test = require('node:test')
const assert = require('node:assert/strict')
const providers = require('./providers.cjs')
const { createRegistry } = require('./registry.cjs')
const { createTenantAiService, validateSettings } = require('./tenant-service.cjs')

const settings = { monthlyBudgetCents: 1000, assignments: { comparison: [
  {provider:'claude',model:'example-c',billing:'platform'},
  {provider:'openai',model:'example-o',billing:'byok'},
] } }
const policy = { maxMonthlyBudgetCents: 2000, requireIndependentFor: ['comparison'], providers: {
  claude:{models:['example-c'],billing:['platform']},
  openai:{models:['example-o'],billing:['byok']},
} }
const request = {task:'comparison', sources:[{id:'a',document:'Example',section:'1',page:1,text:'A test covenant.'}]}
function setup(overrides = {}) {
  const secrets=[], usage=[], reservations=[], calls=[]
  const repo = { getSettings: async()=>({version:3,settings}), saveSettings: async(s,v)=>({settings:s,version:v+1}), appendReport: async()=> 'report-1' }
  const service = createTenantAiService({
    authorize: async({actor,tenantId})=>actor === 'admin' && tenantId === 'tenant-a',
    loadPolicy:async()=>policy, repositoryForTenant:async()=>repo,
    resolveSecret:async(s)=>{secrets.push(s);return 'test-key'},
    reserveBudget:async(r)=>{reservations.push(r);return 'reservation-1'},
    recordUsage:async(r)=>usage.push(r),
    fetchImpl:async(url,params)=>{
      const body=JSON.parse(params.body); calls.push({url,body})
      const text=JSON.stringify({findings:[{topic:'test',kind:'observation',analysis:'Test',evidence:[{sourceId:'a',quote:'A test covenant.'}]}]})
      return {ok:true,json:async()=>url.includes('anthropic')?{stop_reason:'end_turn',content:[{type:'text',text}]}:{status:'completed',output:[{content:[{type:'output_text',text}]}]}}
    }, ...overrides,
  })
  return {service,secrets,usage,reservations,calls}
}
test('hybrid selects platform and tenant credentials independently and records model routes', async()=>{
  const {service,secrets,usage,calls,reservations}=setup()
  const report=await service.run({actor:'admin',tenantId:'tenant-a',request,approvedProviders:['claude','openai']})
  assert.equal(report.status,'ready_for_review');assert.equal(report.settingsVersion,3)
  assert.equal(report.routes[1].billing,'byok')
  assert.deepEqual(secrets.map(s=>s.tenantId),[null,'tenant-a'])
  assert.deepEqual(calls.map(c=>c.body.model),['example-c','example-o'])
  assert.equal(usage.length,1);assert.equal(reservations.length,1)
  assert.ok(!JSON.stringify(report).includes('test-key'))
})
test('deny cross-tenant, unapproved disclosure and unavailable budget before requests',async()=>{
  const {service,calls,secrets}=setup()
  await assert.rejects(service.run({actor:'admin',tenantId:'tenant-b',request,approvedProviders:['claude','openai']}),/authorized/)
  await assert.rejects(service.run({actor:'admin',tenantId:'tenant-a',request,approvedProviders:['claude']}),/disclosure/)
  assert.equal(secrets.length,0);assert.equal(calls.length,0)
  const denied=setup({reserveBudget:async()=>null})
  await assert.rejects(denied.service.run({actor:'admin',tenantId:'tenant-a',request,approvedProviders:['claude','openai']}),/Budget/)
  assert.equal(denied.calls.length,0)
})
test('missing BYOK secret never falls back to platform billing',async()=>{
  const {service,calls}=setup({resolveSecret:async({billing})=>billing==='byok'?null:'platform-key'})
  await assert.rejects(service.run({actor:'admin',tenantId:'tenant-a',request,approvedProviders:['claude','openai']}),/credential/)
  assert.equal(calls.length,0)
})
test('reject unapproved model, raw API key, billing mode and reduced validation',()=>{
  for(const mutate of [
    s=>s.assignments.comparison[0].model='bad',
    s=>s.assignments.comparison[0].apiKey='secret',
    s=>s.assignments.comparison[0].billing='byok',
    s=>s.assignments.comparison.pop(),
    s=>s.monthlyBudgetCents=99999,
  ]) {const copy=structuredClone(settings);mutate(copy);assert.throws(()=>validateSettings(copy,policy))}
})
test('reviewed custom provider registration is extensible and cannot overwrite built-ins',()=>{
  const registry=createRegistry({future:async()=>({})})
  assert.equal(typeof registry.future,'function')
  assert.throws(()=>createRegistry({openai:async()=>({})}))
})
test('Gemini and Grok request contract and bounded output with mocked transport',async()=>{
  const args={instructions:'system',input:'source',maxOutputTokens:256}
  const creds={apiKey:'fake',model:'example'}
  const g=await providers.gemini(args,async(url,o)=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/example:generateContent')
    assert.equal(o.headers['x-goog-api-key'],'fake')
    assert.equal(JSON.parse(o.body).generationConfig.maxOutputTokens,256)
    assert.equal(o.redirect,'error')
    return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'hidden'},{text:'{}'}]}}]})}
  },creds)
  assert.equal(g.text,'{}')
  const x=await providers.grok(args,async(url,o)=>{
    assert.equal(url,'https://api.grok.com/v1/responses')
    assert.equal(JSON.parse(o.body).max_output_tokens,256)
    assert.equal(JSON.parse(o.body).store,false)
    return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:'{}'}]}]})}
  },creds)
  assert.equal(x.text,'{}')
})

test('approved catalog comes from tenant policy and includes centrally added IDs',async()=>{
  const {service}=setup()
  const options=await service.getModelOptions({actor:'admin',tenantId:'tenant-a'})
  assert.deepEqual(options.map(o=>o.model),['example-c','example-o'])
  await assert.rejects(service.getModelOptions({actor:'admin',tenantId:'tenant-b'}),/authorized/)
})
test('connection test is policy- and tenant-scoped, metadata-only, no secret returned',async()=>{
  const {service,secrets,reservations,usage}=setup({fetchImpl:async(url,opts)=>{
    assert.equal(url,'https://api.openai.com/v1/models/example-o')
    assert.equal(opts.method,'GET');assert.equal(opts.body,undefined)
    assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer test-key')
    return {ok:true,json:async()=>({id:'example-o',other:'ignored'})}
  }})
  const args={actor:'admin',tenantId:'tenant-a',provider:'openai',model:'example-o',billing:'byok'}
  await assert.rejects(service.checkModelConnection({...args,tenantId:'tenant-b'}),/authorized/)
  await assert.rejects(service.checkModelConnection({...args,model:'wrong'}),/approved/)
  await assert.rejects(service.checkModelConnection({...args,billing:'platform'}),/approved/)
  assert.equal(secrets.length,0)
  const result=await service.checkModelConnection(args)
  assert.equal(result.status,'metadata_visible');assert.equal(secrets[0].tenantId,'tenant-a')
  assert.ok(!JSON.stringify(result).includes('test-key'))
  assert.equal(reservations.length,0);assert.equal(usage.length,0)
})
test('model checks fail closed on invalid credentials, provider failures, and mismatched details',async()=>{
  const {checkModelMetadata}=require('./model-availability.cjs')
  const base={provider:'gemini',model:'gemini-4-carbon',apiKey:'mock'}
  const request=async(url,opts)=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon')
    assert.equal(opts.headers['x-goog-api-key'],'mock')
    assert.equal(opts.method,'GET')
    return {ok:true,json:async()=>({name:'models/gemini-4-carbon',supportedGenerationMethods:['generateContent']})}
  }
  assert.equal((await checkModelMetadata(base,request)).status,'metadata_visible')
  assert.equal((await checkModelMetadata({...base,apiKey:null},()=>{throw Error('unexpected')})).status,'credential_unavailable')
  assert.equal((await checkModelMetadata(base,async()=>({ok:false,status:403}))).status,'access_denied')
  assert.equal((await checkModelMetadata(base,async()=>({ok:false,status:404}))).status,'model_not_found')
  assert.equal((await checkModelMetadata(base,async()=>({ok:true,json:async()=>({name:'models/different'})}))).status,'unverified_response')
  assert.equal((await checkModelMetadata(base,async()=>{throw Error('mock secret')})).status,'provider_unavailable')
})
