// Server-only PostgreSQL catalog. Use verified actor and placement, never browser credentials.
const {randomUUID}=require('node:crypto')
const {category:validateCategory}=require('./document-categories.cjs')
const MAX_UPLOAD=12*1024*1024
const ID=/^[A-Za-z0-9_-]{1,60}$/
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const SHA=/^[a-f0-9]{64}$/
function validId(v){return typeof v==='string'&&ID.test(v)}
function version(v){if(typeof v!=='string'||!UUID.test(v))throw Error('Invalid version');return v}
function document(v){if(!validId(v))throw Error('Invalid document');return v}
function metadata({id,title,sizeBytes,sha256,category="ccr"}){
 document(id)
 if(typeof title!=='string'||!title.trim()||title.length>300||!Number.isSafeInteger(sizeBytes)||sizeBytes<5||sizeBytes>MAX_UPLOAD||typeof sha256!=='string'||!SHA.test(sha256))throw Error('Invalid PDF metadata')
 return {id,title:title.trim(),sizeBytes,sha256,category:validateCategory(category)}
}
function createDocumentCatalog({pool,tenantId}){
 if(!pool||typeof pool.connect!=='function'||!validId(tenantId))throw Error('Trusted tenant placement required')
 async function scoped(fn){
  const c=await pool.connect()
  try{await c.query('BEGIN');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[tenantId]);const result=await fn(c);await c.query('COMMIT');return result}
  catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
 }
 function one(r){if(r.rows.length!==1)throw Error('Document version unavailable');return r.rows[0]}
 const fields='tenant_id AS "tenantId",document_id AS id,version_id AS "versionId",title,size_bytes AS "sizeBytes",sha256,state,category'
 return {
  tenantId,
  async reserve(input){
   const m=metadata(input),v=randomUUID()
   return scoped(async c=>one(await c.query(`INSERT INTO public.communityportal_document_versions (tenant_id,document_id,version_id,title,size_bytes,sha256,category) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${fields}`,[tenantId,m.id,v,m.title,m.sizeBytes,m.sha256,m.category])))
  },
  async markStored(id,v){return scoped(async c=>one(await c.query(`UPDATE public.communityportal_document_versions SET state='scan_pending' WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3 AND state='upload_pending' RETURNING ${fields}`,[tenantId,document(id),version(v)])))},
  async get(id,v){return scoped(async c=>one(await c.query(`SELECT ${fields} FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3`,[tenantId,document(id),version(v)])))},
  async recordScan(id,v,verdict){
   if(!['clean','rejected'].includes(verdict))throw Error('Invalid scanner verdict')
   return scoped(async c=>one(await c.query(`UPDATE public.communityportal_document_versions SET state=$4 WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3 AND state='scan_pending' RETURNING ${fields}`,[tenantId,document(id),version(v),verdict])))
  },
  async listRecords(categories,{offset=0,limit=50,search=""}={}){
   if(!Array.isArray(categories)||categories.length>30||categories.some(x=>validateCategory(x)==='ccr')||
     !Number.isSafeInteger(offset)||offset<0||offset>100000||!Number.isSafeInteger(limit)||limit<1||limit>100||
     typeof search!=='string'||search.length>200)throw Error('Invalid records query')
   if(!categories.length)return []
   return scoped(async c=>{
    const r=await c.query(`SELECT ${fields},created_at AS "createdAt" FROM public.communityportal_document_versions WHERE tenant_id=$1 AND category=ANY($2::text[]) AND category<>'ccr' AND ($3='' OR strpos(lower(title),lower($3))>0) ORDER BY category,lower(title),created_at DESC,document_id,version_id LIMIT $4 OFFSET $5`,[tenantId,categories,search,limit,offset])
    if(r.rows.some(x=>x.tenantId!==tenantId||!categories.includes(x.category)||x.category==='ccr'))throw Error('Records scope mismatch')
    return r.rows
   })
  },
  async getCleanCovenant(id,v){return scoped(async c=>{const x=one(await c.query(`SELECT ${fields} FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3 AND state='clean' AND category='ccr'`,[tenantId,document(id),version(v)]));if(x.state!=='clean'||x.category!=='ccr'||x.tenantId!==tenantId)throw Error('Document unavailable');return {...x,mediaType:'application/pdf',scanStatus:'clean'}})},
  async select(id,v){return scoped(async c=>one(await c.query(`INSERT INTO public.communityportal_document_selection (tenant_id,document_id,version_id) SELECT tenant_id,document_id,version_id FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id=$2 AND version_id=$3 AND state='clean' AND category='ccr' ON CONFLICT (tenant_id,document_id) DO UPDATE SET version_id=excluded.version_id RETURNING document_id AS id,version_id AS "versionId"`,[tenantId,document(id),version(v)])))},
  async listSelected(){return scoped(async c=>{
   const r=await c.query(`SELECT v.tenant_id AS "tenantId",v.document_id AS id,v.version_id AS "versionId",v.title,v.size_bytes AS "sizeBytes",v.sha256,v.state,v.category FROM public.communityportal_document_selection s JOIN public.communityportal_document_versions v USING (tenant_id,document_id,version_id) WHERE s.tenant_id=$1 ORDER BY v.document_id LIMIT 11`,[tenantId])
   if(r.rows.some(x=>x.tenantId!==tenantId||x.state!=='clean'||x.category!=='ccr'))throw Error('Selected version is not ready')
   return r.rows.map(x=>({...x,mediaType:'application/pdf',scanStatus:'clean'}))
  })}
 }
}
module.exports={createDocumentCatalog,metadata,MAX_UPLOAD,validId,version}
