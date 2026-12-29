const test=require('node:test')
const assert=require('node:assert/strict')
const {validateDatabasePreference,createDatabasePreferenceService,createProviderAwareRouter}=require('./database-placement.cjs')
const preference = {engine:'postgres',mode:'shared',provider:'neon'}
function pool(){const calls=[];return {calls,connect:async()=>({query:async(sql,args)=>{calls.push({sql,args});return {rows:[]}},release(){}})}}
test('only enumerated PostgreSQL preferences accepted; secrets, pool IDs and unknown engines rejected',()=>{
  assert.deepEqual(validateDatabasePreference(preference),preference)
  for(const bad of [{...preference,password:'x'},{...preference,connectionString:'postgres://example'},{...preference,poolId:'a'},{...preference,provider:'https://example.com'},{...preference,engine:'mysql'},{...preference,mode:'x'}])assert.throws(()=>validateDatabasePreference(bad),/Invalid/)
})
test('preference is authorized and pending only, with tenant-approved choices',async()=>{
  const requests=[];const service=createDatabasePreferenceService({authorize:async({actor,tenantId})=>actor==='admin-a'&&tenantId==='a',loadPolicy:async()=>({modes:['shared'],providers:['neon','render']}),recordRequest:async r=>requests.push(r)})
  await assert.rejects(service.getOptions({actor:'resident',tenantId:'a'}),/Not authorized/)
  await assert.rejects(service.requestPreference({actor:'admin-a',tenantId:'b',preference}),/Not authorized/)
  await assert.rejects(service.requestPreference({actor:'admin-a',tenantId:'a',preference:{...preference,provider:'aws'}}),/not approved/)
  const result=await service.requestPreference({actor:'admin-a',tenantId:'a',preference});assert.equal(result.status,'pending_platform_review');assert.equal(requests.length,1)
  assert.deepEqual(Object.keys(result).sort(),['preference','status'])
})
test('trusted active placement switches Neon to Render and preserves same schema and tenant scope',async()=>{
  const neon=pool(),render=pool();let selected='neon'
  const route=createProviderAwareRouter({lookupActivePlacement:async id=>({tenantId:id,status:'active',engine:'postgres',mode:'shared',provider:selected,poolId:selected}),poolRegistry:{neon:{engine:'postgres',provider:'neon',mode:'shared',pool:neon},render:{engine:'postgres',provider:'render',mode:'shared',pool:render}}})
  await (await route('hoa-a')).getSettings();selected='render';await (await route('hoa-a')).getSettings()
  assert.deepEqual(neon.calls,render.calls);assert.equal(render.calls[2].args[0],'hoa-a')
})
test('dedicated and BYODB pools cannot cross tenants or be selected before activation',async()=>{
  const p=pool();let placement={tenantId:'a',status:'active',engine:'postgres',mode:'dedicated',provider:'render',poolId:'a'}
  const route=createProviderAwareRouter({lookupActivePlacement:async()=>placement,poolRegistry:{a:{engine:'postgres',provider:'render',mode:'dedicated',tenantId:'a',pool:p}}})
  await assert.rejects(route('b'),/unavailable/); await (await route('a')).getSettings();assert.equal(p.calls.length,4)
  for(const patch of [{tenantId:'b'},{status:'pending'},{provider:'neon'},{mode:'byodb'},{poolId:'unknown'}]){const original=placement;placement={...original,...patch};await assert.rejects(route('a'),/placement/);placement=original}
  assert.equal(p.calls.length,4)
})
test('BYODB uses only the bound approved customer pool', async()=>{
  const p=pool();const route=createProviderAwareRouter({lookupActivePlacement:async id=>({tenantId:id,status:'active',engine:'postgres',mode:'byodb',provider:'supabase',poolId:'customer'}),poolRegistry:{customer:{engine:'postgres',provider:'supabase',mode:'byodb',tenantId:'customer-a',pool:p}}})
  await (await route('customer-a')).getSettings();await assert.rejects(route('customer-b'),/mismatch/);assert.equal(p.calls[2].args[0],'customer-a')
})
