const {test}=require('node:test'),assert=require('node:assert/strict')
const {validatePolicy,createAccPolicyService,createAccPolicyRepository}=require('./architectural-policy.cjs')
const actor={id:'00000000-0000-4000-8000-000000000001'},id='00000000-0000-4000-8000-000000000002',versionId='00000000-0000-4000-8000-000000000003',tenantId='test-hoa',identity={actor,tenantId}
const item=(id)=>({id,label:id,reference:'Approved guideline section'})
const policy={approvalMode:'majority',guideline:{documentId:id,versionId},checklist:{preliminary:[item('plans')],final:[],improvement:[],authorization:[item('permit')],inspection:[item('inspection')],site:[{...item('driveway'),deadline:{anchor:'actual_occupancy',months:3}}]}}
test('policy validates configurable checklist and dates without default rules',()=>{
 assert.deepEqual(validatePolicy(policy),policy)
 assert.throws(()=>validatePolicy({...policy,approvalMode:'single'}),/Unsupported/)
 assert.throws(()=>validatePolicy({...policy,checklist:{...policy.checklist,authorization:[]}}),/checklist/)
 assert.throws(()=>validatePolicy({...policy,checklist:{...policy.checklist,final:[item('plans')]}}),/Duplicate/)
 assert.throws(()=>validatePolicy({...policy,checklist:{...policy.checklist,site:[{...item('driveway'),deadline:{anchor:'CO',months:3}}]}}),/deadline/)
})
test('configure requires explicit permission and verified guideline in trusted HOA',async()=>{
 let allowed=true,verified=true,placement=tenantId,writes=[]
 const service=createAccPolicyService({authorize:async x=>allowed&&x.actor===actor&&x.tenantId===tenantId&&x.action==='acc.policy.configure',verifyGuideline:async x=>verified&&x.tenantId===tenantId&&x.versionId===versionId,repositoryForTenant:async()=>({tenantId:placement,append:async x=>writes.push(x)})})
 await service.publish(identity,{expectedVersion:0,policy,actorId:id})
 assert.equal(writes[0].actorId,actor.id)
 verified=false;await assert.rejects(service.publish(identity,{expectedVersion:1,policy}),/guideline/)
 allowed=false;await assert.rejects(service.publish(identity,{expectedVersion:1,policy}),/authorized/)
 allowed=true;placement='other';await assert.rejects(service.publish(identity,{expectedVersion:1,policy}),/placement/)
 assert.equal(writes.length,1)
})
test('append serializes versions, scopes tenant, and rejects stale writes',async()=>{
 let current=0;const calls=[]
 const pool={connect:async()=>({query:async(sql,params=[])=>{calls.push([sql,params]);if(sql.includes('max(policy_version)'))return {rows:[{version:current}]};if(sql.includes('RETURNING'))return {rows:[{tenantId,version:++current,policy:JSON.parse(params[2])}]};return {rows:[]}},release(){}})}
 const repo=createAccPolicyRepository({pool,tenantId})
 assert.equal((await repo.append({actorId:actor.id,expectedVersion:0,policy})).version,1)
 assert.match(calls[2][0],/pg_advisory_xact_lock/);assert.equal(calls[1][1][0],tenantId)
 await assert.rejects(repo.append({actorId:actor.id,expectedVersion:0,policy}),/Stale/)
 assert.equal(calls.at(-1)[0],'ROLLBACK')
})
