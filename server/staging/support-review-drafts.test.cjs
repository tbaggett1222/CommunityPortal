const test=require('node:test'),assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {createDraftStore,digest,validateResult}=require('./support-review-drafts.cjs')
const fixtures=require('../document-worker-dev/review-fixtures.json')
function result(mode='single'){
 const fs=fixtures.slice(0,mode==='single'?1:2)
 return {syntheticOnly:true,mode,documents:fs.map(f=>({id:'review-fixture-'+f.id+'-'+randomUUID(),versionId:randomUUID(),title:f.title,sha256:f.sha256})),review:{summary:'Test only',rows:['Amendments','Leasing','Architectural review'].map((topic,i)=>({topic,sources:fs.map(f=>({id:f.id,page:1,quote:f.lines[i+1]})),summary:'Test assessment',risk:'medium',riskOfInaction:'Test risk',recommendedAction:'Test action'}))}}
}
function fake(){
 const rows=new Map(),commands=[]
 const pool={connect:async()=>({release(){},async query(sql,args=[]){
  commands.push({sql,args})
  if(sql.startsWith('SELECT state'))return {rows:rows.has(args[2])?[rows.get(args[2])]:[]}
  if(sql.startsWith('INSERT')){
   if(rows.has(args[2])||[...rows.values()].some(r=>r.state==='running'))return {rows:[]}
   rows.set(args[2],{state:'running',claim:args[3],result:null})
   return {rows:[{claim_id:args[3]}]}
  }
  if(sql.startsWith('UPDATE')){
   const row=rows.get(args[2])
   if(row?.state!=='running'||row.claim!==args[3])return {rows:[]}
   Object.assign(row,{state:args[4],result:args[5]&&JSON.parse(args[5])})
   return {rows:[{claim_id:args[3]}]}
  }
  return {rows:[]}
 }})}
 const identity={tenantId:'communityportal-dev-test',actor:{id:'test'},expiresAt:Date.now()+300000}
 return {commands,rows,pool,identity,store:()=>createDraftStore({pool,identity,authorize:async()=>true})}
}
test('saved report is reused across repository instances; only one claim per mode and source fingerprint',async()=>{
 const f=fake(),a=f.store(),b=f.store()
 assert.notEqual(digest('single'),digest('comparison'))
 assert.deepEqual(await a.read('single'),{state:'ready'})
 const token=await a.claim('single')
 assert.ok(token)
 assert.equal(await b.claim('single'),null)
 assert.equal(await b.claim('comparison'),null)
 assert.deepEqual(await b.read('single'),{state:'running'})
 const expected=validateResult(result(),'single')
 await assert.rejects(b.finish('single',randomUUID(),expected),/claim not active/)
 await a.finish('single',token,expected)
 const cached=await f.store().read('single')
 assert.deepEqual(cached,{state:'verified',result:expected})
 assert.equal(await b.claim('single'),null)
 assert.ok(await b.claim('comparison'))
 assert.ok(f.commands.some(c=>c.sql.includes("set_config('portal.tenant_id'")&&c.args[0]===f.identity.tenantId))
})
test('invalid source references, failure, and denied authorization fail closed',async()=>{
 const f=fake(),a=f.store(),token=await a.claim('single')
 const corrupt=result()
 corrupt.documents[0].sha256='0'.repeat(64)
 await assert.rejects(a.finish('single',token,corrupt),/Invalid source version/)
 await a.finish('single',token,null)
 assert.deepEqual(await a.read('single'),{state:'failed'})
 assert.equal(await a.claim('single'),null)
 assert.throws(()=>createDraftStore({pool:f.pool,identity:{...f.identity,tenantId:'other'},authorize:async()=>true}),/scope/)
 const denied=createDraftStore({pool:f.pool,identity:f.identity,authorize:async x=>x.action!=='documents.governance.read'})
 await assert.rejects(denied.read('single'),/access denied/)
 const expired=createDraftStore({pool:f.pool,identity:{...f.identity,expiresAt:0},authorize:async()=>true})
 await assert.rejects(expired.claim('single'),/access denied/)
})
