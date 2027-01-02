const test=require('node:test'),assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const {createIntegratedReview,createRenderClient,createClaudeClient,validateReview,fromEnv,renderPipeline}=require('./support-integrated-review.cjs')
const fixtures=require('../document-worker-dev/review-fixtures.json')
const tenantId='communityportal-dev-test'
const extraction=selected=>({syntheticOnly:true,documents:selected.map(f=>({id:f.id,sha256:f.sha256,page:1,lines:f.lines,scan:'clean'}))})
function review(sources){return {summary:'Fictional draft',rows:['Amendments','Leasing','Architectural review'].map((topic,i)=>({topic,sources:sources.map(s=>({id:s.id,page:1,quote:s.lines[i+1]})),summary:'Review source',risk:'medium',riskOfInaction:'Potential ambiguity',recommendedAction:'Review with counsel'}))}}
function setup({alter=false,deny=false,corrupt=false}={}){
 const rows=new Map(),objects=new Map(),calls={render:0,claude:0,uploads:0,reserves:0,scanUpdates:0}
 const catalog={tenantId,async reserve(m){calls.reserves++;const versionId=randomUUID(),r={...m,tenantId,versionId,state:'upload_pending'};rows.set(versionId,r);return r},async markStored(id,v){const r=rows.get(v);r.state='scan_pending';return r},async get(id,v){return rows.get(v)},async recordScan(id,v,state){calls.scanUpdates++;const r=rows.get(v);r.state=state;return r}}
 const storage={async putImmutable({key,body}){calls.uploads++;objects.set(key,Buffer.from(body))},async openObject({key}){const body=Buffer.from(objects.get(key));if(alter)body[10]^=1;return [body]}}
 const run=createIntegratedReview({render:async selected=>{calls.render++;for(const f of selected){const p=spawnSync('pdftotext',['-layout','-','-'],{input:Buffer.from(f.pdf,'base64'),encoding:'utf8'});assert.equal(p.status,0);assert.deepEqual(p.stdout.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),f.lines)}const r=extraction(selected);if(corrupt)r.documents[0].sha256='0'.repeat(64);return r},claude:async sources=>{calls.claude++;return review(sources)}})
 return {rows,objects,calls,run:(mode,reuse=null)=>run({identity:{tenantId,actor:{id:'synthetic'},expiresAt:Date.now()+600000},catalog,storage,authorize:async()=>!deny,count:async()=>{if(reuse)throw Error('Reuse must not count capacity');return rows.size},mode,reuse})}
}
for(const mode of ['single','comparison'])test(mode+' stores retrieves scans and reviews correct source set',async()=>{
 const x=setup(),r=await x.run(mode)
 assert.equal(r.documents.length,mode==='single'?1:2);assert.equal(r.review.rows[0].sources.length,r.documents.length)
 assert.equal(x.calls.claude,1);assert.equal(x.calls.render,1);assert.ok([...x.rows.values()].every(r=>r.state==='clean'))
})
test('reuse existing clean immutable versions for both modes at capacity; no catalog updates or uploads',async()=>{
 const x=setup(),seed=await x.run('comparison')
 const before={...x.calls}
 const reuse=async f=>[...x.rows.values()].find(row=>row.sha256===f.sha256)
 for(const mode of ['single','comparison']){
  const r=await x.run(mode,reuse)
  assert.deepEqual(r.documents,seed.documents.slice(0,mode==='single'?1:2))
 }
 assert.equal(x.calls.uploads,before.uploads);assert.equal(x.calls.reserves,before.reserves);assert.equal(x.calls.scanUpdates,before.scanUpdates)
 assert.equal(x.calls.render,before.render+2);assert.equal(x.calls.claude,before.claude+2)
})
test('reuse rejects missing, pending, wrong-tenant, wrong-title or altered stored bytes before paid provider calls',async()=>{
 for(const invalid of ['missing','pending','tenant','title','bytes']){
  const x=setup();await x.run('comparison')
  const before={...x.calls}
  if(invalid==='bytes')for(const bytes of x.objects.values())bytes[10]^=1
  const reuse=async f=>{
   const row=[...x.rows.values()].find(r=>r.sha256===f.sha256)
   if(invalid==='missing')return null
   if(invalid==='pending')return {...row,state:'scan_pending'}
   if(invalid==='tenant')return {...row,tenantId:'other'}
   if(invalid==='title')return {...row,title:'Other title'}
   return row
  }
  await assert.rejects(x.run('comparison',reuse),/PIPELINE_FAILED/)
  assert.deepEqual(x.calls,before)
 }
})
test('reuse rechecks storage after Render and suppresses Claude on a changed version',async()=>{
 const x=setup();await x.run('single')
 const before={...x.calls},row=[...x.rows.values()][0]
 let reads=0
 const reuse=async()=>row
 // A clean row becomes unavailable during extraction. Catalog lookup checks the latest state.
 const runner=createIntegratedReview({render:async selected=>{row.state='rejected';return extraction(selected)},claude:async()=>{assert.fail('Claude must not run')}})
 const catalog={tenantId,get:async()=>row,recordScan:async()=>assert.fail('No catalog writes')}
 await assert.rejects(runner({identity:{tenantId,actor:{id:'synthetic'},expiresAt:Date.now()+600000},catalog,storage:{openObject:async()=>{reads++;return [...x.objects.values()]}},authorize:async()=>true,count:async()=>assert.fail('No quota count'),mode:'single',reuse}),/PIPELINE_FAILED/)
 assert.equal(reads,1)
 assert.deepEqual(x.calls,before)
})
test('denied scope, tampered storage or invalid remote evidence never invokes Claude',async()=>{
 for(const options of [{deny:true},{alter:true},{corrupt:true}]){const x=setup(options);await assert.rejects(x.run('single'));assert.equal(x.calls.claude,0);assert.ok([...x.rows.values()].every(r=>r.state!=='clean'))}
})
test('source quotes must match exact same document and provision',()=>{
 const sources=fixtures.map(f=>({...f,page:1}));const r=review(sources);r.rows[0].sources[1].quote=sources[0].lines[1];assert.throws(()=>validateReview(r,sources),/REVIEW_VALIDATION/)
})
for(const status of ['completed','succeeded'])test('Render client accepts '+status+' with one matching terminal result',async()=>{
 let calls=0;const id='trn-test'
 const run=createRenderClient('fake',{sleep:async()=>{},fetchImpl:async(url,config)=>{
  calls++;if(calls===1){assert.equal(url,'https://api.render.com/v1/task-runs');const body=JSON.parse(config.body);assert.equal(body.task,'communityportal-dev/document-review-fixture');assert.deepEqual(body.input,[[{id:fixtures[0].id,pdf:fixtures[0].pdf,sha256:fixtures[0].sha256}]]);return Response.json({id})}
  assert.equal(url,'https://api.render.com/v1/task-runs/'+id);return Response.json({id,status,results:[extraction(fixtures.slice(0,1))]})
 }})
 await assert.rejects(run([{...fixtures[0],pdf:'unknown'}]),/FIXTURE_INTEGRITY/);assert.equal(calls,0)
 assert.equal((await run(fixtures.slice(0,1))).syntheticOnly,true);assert.equal(calls,2)
})
test('Render client rejects failed or malformed terminal responses',async()=>{
 const id='trn-test',result=extraction(fixtures.slice(0,1))
 for(const [response,expected] of [
  [{id,status:'failed',results:[result]},/RENDER_FAILED/],
  [{id,status:'completed',error:'example error',results:[result]},/RENDER_FAILED/],
  [{id,status:'completed',results:[]},/RENDER_FORMAT/],
  [{id:'trn-other',status:'completed',results:[result]},/RENDER_FORMAT/]
 ]){
  const call=createRenderClient('fake',{sleep:async()=>{},fetchImpl:async(_url,config)=>Response.json(config.method==='POST'?{id}:response)})
  await assert.rejects(call(fixtures.slice(0,1)),expected)
 }
})
test('Claude client sends verified source excerpts and checks response',async()=>{
 const sources=fixtures.map(f=>({id:f.id,title:f.title,lines:f.lines,page:1}))
 const call=createClaudeClient('fake',{fetchImpl:async(url,config)=>{assert.equal(url,'https://api.anthropic.com/v1/messages');assert.deepEqual(JSON.parse(JSON.parse(config.body).messages[0].content).sources,sources);return Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(review(sources))}]})}})
 assert.equal((await call(sources,'comparison')).rows.length,3)
})
test('off by default; non-development configuration rejected',()=>{
 assert.equal(fromEnv({}),null);assert.throws(()=>fromEnv({PORTAL_SUPPORT_DOCUMENT_PIPELINE:'yes'}),/PIPELINE_CONFIG/)
})

test('responsive review renders manual controls, verified evidence and escaped content',()=>{
 const sources=fixtures.map(f=>({...f,page:1}))
 const value=review(sources);value.summary='<script>test</script>'
 const html=renderPipeline({single:{state:'verified',result:{review:value}},comparison:{state:'ready'}},'<token>')
 assert.match(html,/id="single-review"/)
 assert.match(html,/id="comparison-review"/)
 assert.match(html,/Verified fictional draft/)
 assert.match(html,/review-sources/)
 assert.match(html,/review-risk-medium/)
 assert.match(html,/Risk of inaction/)
 assert.match(html,/Recommended action/)
 assert.match(html,/&lt;script&gt;test&lt;\/script&gt;/)
 assert.match(html,/value="&lt;token&gt;"/)
 assert.doesNotMatch(html,/<script>/)
 assert.equal((html.match(/method="post"/g)||[]).length,1)
 assert.match(renderPipeline({single:{state:'running'},comparison:{state:'ready'}},'token'),/<button disabled>/)
})
