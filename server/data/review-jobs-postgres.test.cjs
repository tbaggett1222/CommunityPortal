const test=require('node:test')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {createReviewJobRepository}=require('./review-jobs-postgres.cjs')
function pool(responses){
 const calls=[]
 return {calls,async connect(){return {async query(sql,args=[]){calls.push({sql,args});if(/^(BEGIN|COMMIT|ROLLBACK|SELECT set_config)/.test(sql))return {rows:[]};return {rows:responses.shift()||[]}},release(){calls.push({sql:'release'})}}}}
}
const job={actor:'admin',sourceDigest:'a'.repeat(64),settingsVersion:1,approvedProviders:['gemini','claude']}
test('queue writes are transaction scoped, canonicalizes consent and deduplicates only identical active job',async()=>{
 const id=randomUUID(),p=pool([[],[{job_id:id}]]),r=createReviewJobRepository(p,'hoa-a')
 assert.equal(await r.enqueue(job),id)
 assert.deepEqual(p.calls[1].args,['hoa-a']);assert.equal(p.calls[2].args[3],'["claude","gemini"]')
 assert.match(p.calls[2].sql,/ON CONFLICT/);assert.match(p.calls[3].sql,/actor_id=\$2/);assert.match(p.calls[3].sql,/source_digest=\$4/)
 assert.equal(p.calls.at(-2).sql,'COMMIT')
})
test('other active job blocks and rolls back, invalid inputs never query',async()=>{
 const p=pool([[],[]]),r=createReviewJobRepository(p,'hoa-a')
 await assert.rejects(r.enqueue(job),/Another review/)
 assert.equal(p.calls.at(-2).sql,'ROLLBACK')
 const n=p.calls.length;await assert.rejects(r.enqueue({...job,approvedProviders:['unknown']}),/Invalid provider/)
 assert.equal(p.calls.length,n)
})
test('claim uses tenant and skip-locked; completion binds claim and tenant',async()=>{
 const id=randomUUID(),claimId=randomUUID(),draftId=randomUUID()
 const p=pool([[{job_id:id,claim_id:claimId,actor_id:'admin',approved_providers:['claude'],source_digest:'a'.repeat(64),settings_version:1}],[{job_id:id}],[]]),r=createReviewJobRepository(p,'hoa-a')
 const claimed=await r.claim();assert.equal(claimed.id,id);assert.match(p.calls[2].sql,/FOR UPDATE SKIP LOCKED/)
 await r.finish({id,claimId,state:'completed',draftId})
 const finish=p.calls.find(c=>c.sql?.includes("SET state=$4"));assert.deepEqual(finish.args,['hoa-a',id,claimId,'completed',draftId])
 await assert.rejects(r.finish({id,claimId,state:'failed'}),/not owned/)
})
test('job read checks exact actor and tenant; invalid UUID does not query',async()=>{
 const p=pool([[]]),r=createReviewJobRepository(p,'hoa-a')
 assert.equal(await r.get({actor:'admin',id:randomUUID()}),null);assert.match(p.calls[2].sql,/actor_id=\$3/)
 const n=p.calls.length;assert.equal(await r.get({actor:'admin',id:'not-a-uuid'}),null);assert.equal(p.calls.length,n)
})
