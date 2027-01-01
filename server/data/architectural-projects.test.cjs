const {test}=require('node:test')
const assert=require('node:assert/strict')
const {transitionAllowed,createArchitecturalRepository,createArchitecturalService}=require('./architectural-projects.cjs')
const actorId='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003'
const tenantId='test-hoa',identity={tenantId,actor:{id:actorId}}
const row={id,tenantId,submittedBy:actorId,lotKey:'TEST-1',projectType:'new_build',title:'Synthetic',stage:'submitted',revision:1}
test('lifecycle requires review, approval, and inspection; terminal states stay terminal',()=>{
 for(const [a,b] of [['submitted','under_review'],['submitted','incomplete_submission'],['incomplete_submission','submitted'],['under_review','incomplete_submission'],['construction','incomplete_requirements'],['construction','non_compliant'],['inspection','incomplete_requirements'],['inspection','non_compliant'],['incomplete_requirements','non_compliant'],['non_compliant','incomplete_requirements'],['incomplete_requirements','construction'],['non_compliant','construction'],['under_review','revision_requested'],['revision_requested','submitted'],['under_review','approved'],['approved','construction'],['construction','inspection'],['inspection','completed'],['construction','site_requirements_outstanding'],['completed','site_requirements_outstanding'],['site_requirements_outstanding','inspection'],['inspection','construction']])assert.equal(transitionAllowed(a,b),true)
 for(const [a,b] of [['submitted','approved'],['incomplete_submission','approved'],['incomplete_requirements','completed'],['non_compliant','completed'],['non_compliant','inspection'],['incomplete_requirements','inspection'],['approved','completed'],['construction','completed'],['completed','construction'],['site_requirements_outstanding','completed'],['declined','approved'],['withdrawn','submitted'],['__proto__','submitted']])assert.equal(transitionAllowed(a,b),false)
})
test('service verifies actor capability, tenant placement and current lot assignment; ignores client authority fields',async()=>{
 const calls=[],actions=new Set(['acc.submit','acc.read_own','acc.update_own'])
 let approved=true
 const repository={tenantId,create:async input=>(calls.push(input),row),list:async input=>(calls.push(input),[row,{...row,submittedBy:other},{...row,tenantId:'other'}]),transition:async input=>(calls.push(input),row)}
 const service=createArchitecturalService({authorize:async x=>x.actor===identity.actor&&x.tenantId===tenantId&&actions.has(x.action),repositoryForTenant:async()=>repository,hasApprovedLot:async x=>approved&&x.lotKey==='TEST-1'})
 await service.submit(identity,{lotKey:'TEST-1',title:'Synthetic',projectType:'new_build',actorId:other,tenantId:'other',stage:'approved'})
 assert.deepEqual(calls[0],{actorId,lotKey:'TEST-1',title:'Synthetic',projectType:'new_build'})
 await assert.rejects(service.submit(identity,{lotKey:'OTHER',title:'Synthetic',projectType:'new_build'}),/Approved lot/)
 assert.deepEqual(await service.list(identity,{all:true}),[row]);assert.equal(calls.at(-1).all,false)
 approved=false;assert.deepEqual(await service.list(identity),[])
 await assert.rejects(service.transition(identity,{id,stage:'approved',expectedRevision:1,reason:'Test',all:true}),/Not authorized/)
 await service.transition(identity,{id,stage:'withdrawn',expectedRevision:1,reason:'Test',all:true});assert.equal(calls.at(-1).all,false);assert.equal(await calls.at(-1).checkLot('TEST-1'),false)
 actions.add('acc.review');await service.transition(identity,{id,stage:'under_review',expectedRevision:1,reason:'Test'});assert.equal(calls.at(-1).all,true)
 await assert.rejects(service.list({...identity,tenantId:'other'}),/Not authorized/)
 await assert.rejects(service.list({...identity,actor:{id:actorId}}),/Not authorized/)
})
function fixture({previous=row,failEvent=false}={}){
 const calls=[]
 const pool={connect:async()=>({query:async(sql,args=[])=>{
  calls.push([sql,args])
  if(sql.includes('FOR UPDATE'))return {rows:[previous]}
  if(sql.includes('UPDATE public.communityportal_acc_projects'))return {rows:[{...previous,revision:previous.revision+1,stage:args[2]}]}
  if(sql.includes('INSERT INTO public.communityportal_acc_events')&&failEvent)throw Error('Audit failure')
  return {rows:[]}
 },release:()=>calls.push(['RELEASE'])})}
 return {calls,repo:createArchitecturalRepository({pool,tenantId})}
}
test('transition locks record, scopes tenant, checks revision, and commits audit in one transaction',async()=>{
 const {calls,repo}=fixture()
 const result=await repo.transition({id,actorId,all:true,expectedRevision:1,stage:'under_review',reason:'Begin review'})
 assert.equal(result.stage,'under_review')
 assert.equal(calls[0][0],'BEGIN');assert.deepEqual(calls[1][1],[tenantId])
 assert.match(calls[2][0],/tenant_id=\$1.*FOR UPDATE/)
 assert.deepEqual(calls[4][1],[tenantId,id,2,actorId,'submitted','under_review','Begin review'])
 assert.equal(calls[5][0],'COMMIT');assert.equal(calls[6][0],'RELEASE')
})
test('stale revisions, cross-tenant rows, revoked lots and audit failure roll back',async()=>{
 for(const [options,input,error] of [[{}, {expectedRevision:2},/Stale/],[{previous:{...row,tenantId:'other'}},{},/unavailable/],[{previous:{...row,submittedBy:other}},{all:false,stage:'withdrawn'},/unavailable/],[{},{all:false,stage:'withdrawn',checkLot:async()=>false},/Not authorized/],[{failEvent:true},{},/Audit failure/]]){
  const {repo,calls}=fixture(options)
  await assert.rejects(repo.transition({id,actorId,all:true,expectedRevision:1,stage:'under_review',reason:'Test',...input}),error)
  assert.equal(calls.at(-2)[0],'ROLLBACK');assert.equal(calls.at(-1)[0],'RELEASE')
 }
})
