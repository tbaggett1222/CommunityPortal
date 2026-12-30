const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const root=path.resolve(__dirname,'..')
for(const [label,file] of [['standalone','app.js'],['React source','src/App.tsx']]){
  const code=fs.readFileSync(path.join(root,file),'utf8')
  if(label==='standalone')new vm.Script(code)
  const start=code.indexOf('const MODULE_PREVIEW_STORAGE'),end=code.indexOf('function AdminModulesPage',start)
  assert.ok(start>=0&&end>start)
  const f=vm.runInNewContext(code.slice(start,end)+';({defaultModulePreview,normalizeModulePreview,validateModulePreview,modulePageEnabled,toAiSettingsPreview,catalogModels,recommendedModel,isCatalogModel})')
  test(label+' preserves existing modules and blocks hidden routes',()=>{
    const d=f.defaultModulePreview()
    assert.equal(d.modules.core,true);assert.equal(d.modules.ai,false)
    for(const page of ['documents','str','comments','dashboard'])assert.equal(f.modulePageEnabled(page,d.modules),true)
    d.modules.vote=false;assert.equal(f.modulePageEnabled('str',d.modules),false)
    assert.equal(f.modulePageEnabled('admin-votes',d.modules),true)
    assert.equal(f.normalizeModulePreview({modules:{core:false,unknown:true,vote:false}}).modules.core,true)
  })
  test(label+' hybrid task routes validate and export without credentials',()=>{
    const d=f.defaultModulePreview()
    d.monthlyBudgetCents=1500
    d.assignments.comparison=[{provider:'claude',model:'claude-opus-5-6',billing:'platform'},{provider:'gemini',model:'gemini-4-carbon',billing:'byok',apiKey:'ignored'}]
    const result=f.toAiSettingsPreview(f.validateModulePreview(d))
    assert.equal(result.monthlyBudgetCents,1500);assert.equal(result.assignments.comparison[1].billing,'byok')
    assert.equal(Object.hasOwn(result.assignments.comparison[1],'apiKey'),false)
    d.mode='platform';assert.throws(()=>f.validateModulePreview(d))
    d.mode='hybrid';d.assignments.comparison[1].provider='claude';assert.throws(()=>f.validateModulePreview(d))
    d.assignments.comparison[1].provider='gemini';d.assignments.comparison[1].model='sk-example-secret';assert.throws(()=>f.validateModulePreview(d))
  })
  test(label+' selects task recommendations, validates the catalog and preserves legacy IDs',()=>{
    const catalog=require('../config/ai-model-catalog.json')
    for(const provider of Object.keys(catalog)) assert.equal(JSON.stringify(f.catalogModels(provider)),JSON.stringify(catalog[provider]))
    assert.equal(f.recommendedModel('gemini','comparison'),'gemini-4-carbon')
    assert.equal(f.recommendedModel('gemini','extraction'),'gemini-helium')
    assert.equal(f.recommendedModel('gemini','communications'),'gemini-4-neon')
    const d=f.defaultModulePreview()
    d.assignments.comparison=[{provider:'gemini',model:'old-model',billing:'byok'}]
    assert.equal(f.normalizeModulePreview(d).assignments.comparison[0].model,'old-model')
    assert.equal(f.toAiSettingsPreview(d).assignments.comparison[0].model,'old-model')
    assert.throws(()=>f.validateModulePreview(d),/catalog/)
    d.assignments.comparison[0].model='gpt-6.2-sol';assert.throws(()=>f.validateModulePreview(d),/catalog/)
    d.assignments.comparison[0].model='gemini-4-carbon';assert.doesNotThrow(()=>f.validateModulePreview(d))
  })
  test(label+' no enabled paid request by default, invalid budgets refused',()=>{
    const d=f.defaultModulePreview();assert.equal(d.monthlyBudgetCents,0);assert.equal(Object.keys(d.assignments).length,0)
    d.monthlyBudgetCents=-1;assert.throws(()=>f.validateModulePreview(d))
    d.monthlyBudgetCents=1;d.modules.core=false;assert.throws(()=>f.validateModulePreview(d))
  })
  test(label+' includes the requested theme colors',()=>{
    const a=code.indexOf(label==='standalone'?'var THEME_PRESETS =':'let THEME_PRESETS =')
    const z=code.indexOf(label==='standalone'?'var normalizeThemePresetId =':'let normalizeThemePresetId =',a)
    const themes=vm.runInNewContext(code.slice(a,z)+';THEME_PRESETS')
    for(const id of ['forest','coastal','slate','sunrise','navy-teal','navy-sky','indigo-gold'])assert.ok(themes[id])
    assert.equal(themes['navy-teal'].colors.forest,'#102638');assert.equal(themes['navy-sky'].colors.stone,'#38BDF8')
  })
}
const {validateModules,createTenantModuleService}=require('../server/config/module-policy.cjs')
const defaults={core:true,unity:true,connect:false,vote:false,insights:false,ai:false,support:false}
test('server rejects core removal, unknown modules and unentitled activation',()=>{
  assert.throws(()=>validateModules({...defaults,core:false},['unity']))
  assert.throws(()=>validateModules({...defaults,extra:true},['unity']))
  assert.throws(()=>validateModules({...defaults,ai:true},['unity']))
  assert.deepEqual(validateModules(defaults,['unity']),defaults)
})
test('trusted service checks authorization, entitlement, version and disabled AI',async()=>{
  let saved={settings:defaults,version:1};let writes=0
  const repo={getSettings:async()=>saved,saveSettings:async(settings,version)=>{assert.equal(version,saved.version);writes++;saved={settings,version:version+1};return saved}}
  const service=createTenantModuleService({authorize:async({actor,tenantId,action})=>tenantId==='test'&&(actor==='admin'||actor==='resident'&&action==='ai.run'),loadEntitlements:async()=>['unity','ai'],repositoryForTenant:async()=>repo})
  assert.equal(await service.authorizeAction({actor:'resident',tenantId:'test',action:'ai.run'}),false)
  await assert.rejects(service.saveSettings({actor:'resident',tenantId:'test',modules:{...defaults,ai:true},expectedVersion:1}))
  await assert.rejects(service.saveSettings({actor:'admin',tenantId:'other',modules:{...defaults,ai:true},expectedVersion:1}))
  await assert.rejects(service.saveSettings({actor:'admin',tenantId:'test',modules:{...defaults,ai:true}}))
  assert.equal(writes,0)
  await service.saveSettings({actor:'admin',tenantId:'test',modules:{...defaults,ai:true},expectedVersion:1})
  assert.equal(await service.authorizeAction({actor:'resident',tenantId:'test',action:'ai.run'}),true)
  assert.equal(await service.authorizeAction({actor:'resident',tenantId:'other',action:'ai.run'}),false)
})

