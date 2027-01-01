const test=require('node:test'),assert=require('node:assert/strict')
const {createSingleCovenantJobs}=require('./single-covenant-jobs.cjs')
const {createAutomaticPolicyService}=require('./single-covenant-policy.cjs')
const v='00000000-0000-4000-8000-000000000001',sha256='a'.repeat(64)
function mock(handler){
 const calls=[]
 return {calls,pool:{connect:async()=>({query:async(sql,args)=>{calls.push({sql,args});return handler(sql,args)||{rows:[]}},release(){}})}}
}
test('queue only reads clean CC&Rs; repeated enqueue does not duplicate or change comparison selection',async()=>{
 let inserted=false
 const m=mock(sql=>sql.startsWith('SELECT v.document_id')?{rows:[{document_id:'a',version_id:v,sha256}]}:sql.includes('INSERT INTO public.communityportal_single_covenant_jobs')?{rows:inserted?[]:(inserted=true,[{job_id:v}])}:null)
 const q=createSingleCovenantJobs({pool:m.pool,tenantId:'hoa-a'}),p={actor:'admin',policyVersion:1,settingsVersion:1,approvedProviders:['claude']}
 assert.equal(await q.enqueueClean(p),1);assert.equal(await q.enqueueClean(p),0)
 assert.ok(m.calls.every(x=>!x.sql.includes('communityportal_review_jobs')&&!x.sql.includes('document_selection')))
 assert.ok(m.calls.filter(x=>x.sql.includes('INSERT INTO')).every(x=>x.sql.includes("state='clean' AND category='ccr'")&&x.sql.includes('ON CONFLICT')&&x.args[0]==='hoa-a'))
})
test('reject foreign or published draft before any query; conditional finish is claim scoped',async()=>{
 const m=mock(sql=>sql.startsWith('UPDATE')?{rows:[{job_id:v}]}:null),q=createSingleCovenantJobs({pool:m.pool,tenantId:'hoa-a'})
 const job={id:v,claimId:v,documentId:'a',versionId:v,sha256}
 const draft={kind:'single_covenant_assessment_draft',mode:'single_document',document:{id:'a',versionId:v,sha256},requiresHumanReview:true,published:false,status:'ready_for_review'}
 await assert.rejects(q.finish({job,state:'completed',draft:{...draft,published:true}}));assert.equal(m.calls.length,0)
 await q.finish({job,state:'completed',draft})
 const update=m.calls.find(x=>x.sql.startsWith('UPDATE'));assert.equal(update.args[0],'hoa-a');assert.equal(update.args[2],v);assert.match(update.sql,/claim_id=\$3/)
})
test('durable consent version guarded; nonadmin cannot update policy',async()=>{
 const m=mock(sql=>sql.startsWith('INSERT')?{rows:[{version:1,enabled:true}]}:null)
 const service=createAutomaticPolicyService({poolForTenant:async()=>m.pool,authorize:async({actor})=>actor==='admin'})
 const p={actor:'admin',tenantId:'hoa-a',expectedVersion:0,enabled:true,approvedProviders:['claude']}
 await assert.rejects(service.save({...p,actor:'resident'}),/authorized/);assert.equal(m.calls.length,0)
 assert.equal((await service.save(p)).version,1)
 await assert.rejects(service.save({...p,expectedVersion:1}),/version changed/)
})
