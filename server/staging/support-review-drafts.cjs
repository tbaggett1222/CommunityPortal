// Development-only persistent fixture review state. Never publishes or retries.
const {createHash,randomUUID}=require('node:crypto')
const {validateReview}=require('./support-integrated-review.cjs')
const {canAccessDocument}=require('../data/document-categories.cjs')
const fixtures=require('../document-worker-dev/review-fixtures.json')
const TENANT='communityportal-dev-test'
const modes={single:1,comparison:2}
const revision=1
function selected(mode){
 if(!Object.hasOwn(modes,mode))throw Error('Invalid review mode')
 return fixtures.slice(0,modes[mode])
}
function digest(mode){return createHash('sha256').update(JSON.stringify([revision,mode,selected(mode).map(f=>f.sha256)])).digest('hex')}
function validateResult(result,mode){
 const fs=selected(mode)
 if(result?.syntheticOnly!==true||result.mode!==mode||!Array.isArray(result.documents)||result.documents.length!==fs.length)throw Error('Invalid draft')
 const documents=result.documents.map((d,i)=>{
  const f=fs[i]
  if(!/^review-fixture-[ab]-[a-f0-9-]{36}$/.test(d.id)||!d.id.startsWith('review-fixture-'+f.id+'-')||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(d.versionId)||d.title!==f.title||d.sha256!==f.sha256)throw Error('Invalid source version')
  return {id:d.id,versionId:d.versionId,title:d.title,sha256:d.sha256}
 })
 return {syntheticOnly:true,mode,documents,review:validateReview(result.review,fs.map(f=>({...f,page:1})))}
}
function createDraftStore({pool,identity,authorize,now=Date.now}){
 if(identity?.tenantId!==TENANT||typeof authorize!=='function')throw Error('Invalid review scope')
 async function allowed(){
  if(identity.expiresAt<=now()||!await authorize({...identity,action:'unity.write'})||!await canAccessDocument({...identity,authorize,category:'ccr',operation:'read'})||!await canAccessDocument({...identity,authorize,category:'ccr',operation:'write'}))throw Error('Review access denied')
 }
 async function scoped(fn){
  await allowed()
  const c=await pool.connect()
  try{
   await c.query('BEGIN')
   await c.query("SELECT set_config('portal.tenant_id',$1,true)",[TENANT])
   const result=await fn(c)
   await allowed()
   await c.query('COMMIT')
   return result
  }catch(err){try{await c.query('ROLLBACK')}catch{}throw err}finally{c.release()}
 }
 async function read(mode){
  return scoped(async c=>{
   const {rows}=await c.query('SELECT state,result FROM public.communityportal_dev_review_drafts WHERE tenant_id=$1 AND mode=$2 AND source_digest=$3',[TENANT,mode,digest(mode)])
   if(!rows.length)return {state:'ready'}
   if(rows.length!==1)throw Error('Invalid draft state')
   const row=rows[0]
   if(row.state==='verified')return {state:'verified',result:validateResult(row.result,mode)}
   if(row.state==='failed')return {state:'failed'}
   if(row.state==='running')return {state:'running'}
   throw Error('Invalid draft state')
  })
 }
 async function claim(mode){
  const token=randomUUID()
  return scoped(async c=>{
   const r=await c.query("INSERT INTO public.communityportal_dev_review_drafts (tenant_id,mode,source_digest,claim_id,state) VALUES ($1,$2,$3,$4,'running') ON CONFLICT DO NOTHING RETURNING claim_id",[TENANT,mode,digest(mode),token])
   return r.rows.length===1?token:null
  })
 }
 async function finish(mode,token,result){
  const clean=result?validateResult(result,mode):null
  return scoped(async c=>{
   const r=await c.query("UPDATE public.communityportal_dev_review_drafts SET state=$5,result=$6::jsonb,finished_at=now() WHERE tenant_id=$1 AND mode=$2 AND source_digest=$3 AND claim_id=$4 AND state='running' RETURNING claim_id",[TENANT,mode,digest(mode),token,clean?'verified':'failed',clean?JSON.stringify(clean):null])
   if(r.rows.length!==1)throw Error('Review claim not active')
   return clean
  })
 }
 return {read,claim,finish}
}
module.exports={createDraftStore,digest,validateResult}
