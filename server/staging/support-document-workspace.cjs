// Development integration only. Browser upload accepts only the exact known fixture. No real documents or AI.
// Known fixtures use the same private catalog, intake, and scanner orchestration as real documents.
const {randomUUID,createHash}=require('node:crypto')
const {createDocumentCatalog,version}=require('../data/document-catalog.cjs')
const {createDocumentIntake,createDocumentScanner,createPrivateS3Store}=require('../data/document-intake.cjs')
const {objectKey}=require('../data/stored-covenants.cjs')
const {canAccessDocument}=require('../data/document-categories.cjs')
const {createRoleAccess}=require('../security/role-policy.cjs')
const {syntheticPdf}=require('./support-document-storage.cjs')
const TENANT='communityportal-dev-test',OTHER='communityportal-dev-denied',ROLE='communityportal_dev_document_runtime'
const ORIGIN='https://br-calm-river-blkx24oo.storage.c-17.us-east-1.aws.neon.tech'
const FIXTURES=Object.freeze({ccr:'Synthetic CC&R',acc_guidelines:'Synthetic ACC guidelines',contractor_invoice:'Synthetic contractor invoice'})
const PREFIX='synthetic-doc-'
const SCAN_PREFIX='synthetic-doc-scan-'
const FAILURE=Object.freeze({
 database_auth:'Document database login rejected. Check the restricted role password in Render.',
 database_connect:'Document database connection failed or timed out.',
 database_role:'Restricted document database verification failed.',
 membership:'Test membership or tenant isolation verification failed.',
 authorization:'Document access authorization failed or expired.',
 catalog_list:'Document library query failed.',
 catalog_reserve:'Document catalog reservation failed.',
 catalog_update:'Document catalog state update failed.',
 catalog_read:'Document catalog read failed.',
 storage_write:'Private storage upload failed. Check the branch storage credentials and bucket.',
 storage_read:'Private storage retrieval failed.',
 fixture_integrity:'Synthetic fixture integrity or scan verification failed.',
 scanner:'The configured malware scanner could not complete verification. The document remains quarantined.',
 workspace:'Document workspace operation failed.'
})
function failureCode(stage,error){
 if(stage==='database_role'){
  if(['28P01','28000'].includes(error?.code))return 'database_auth'
  if(['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','57P01','08001','08006'].includes(error?.code))return 'database_connect'
 }
 return Object.hasOwn(FAILURE,stage)?stage:'workspace'
}
const fixtureId=id=>typeof id==='string'&&/^synthetic-doc-(?:upload-|scan-)?[a-f0-9-]{36}$/.test(id)
const sha=b=>createHash('sha256').update(b).digest('hex')
const body=syntheticPdf(),hash=sha(body)
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function validateRecord(row){
 if(!row||row.tenantId!==TENANT||!fixtureId(row.id)||!Object.hasOwn(FIXTURES,row.category)||row.title!==FIXTURES[row.category]||row.sha256!==hash||row.sizeBytes!==body.length||!['upload_pending','scan_pending','clean','rejected'].includes(row.state))throw Error('Fixture unavailable')
 version(row.versionId)
 return row
}
async function verifyRuntime(pool){
 const r=await pool.query(`SELECT current_user AS role,current_database() AS db,
 r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolinherit,r.rolreplication,
 EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership,
 c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) AS owner,
 has_schema_privilege(current_user,'public','CREATE') AS schema_create,
 has_table_privilege(current_user,c.oid,'SELECT') AS can_read,
 has_table_privilege(current_user,c.oid,'INSERT') AS can_insert,
 has_table_privilege(current_user,c.oid,'UPDATE') AS can_update,
 has_table_privilege(current_user,c.oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') AS excessive,
 has_table_privilege(current_user,'public.communityportal_memberships','SELECT') AS identity_read,
 has_table_privilege(current_user,'public.communityportal_review_jobs','SELECT') AS comparison_read,
 has_table_privilege(current_user,'public.communityportal_single_covenant_jobs','SELECT') AS single_read,
 has_table_privilege(current_user,'public.communityportal_document_selection','SELECT,INSERT,UPDATE') AS selection_access
 FROM pg_roles r JOIN pg_class c ON c.oid='public.communityportal_document_versions'::regclass WHERE r.rolname=current_user`)
 const v=r.rows[0]
 if(r.rows.length!==1||v.role!==ROLE||v.db!=='communityportal_dev'||v.owner===ROLE||['relrowsecurity','relforcerowsecurity','can_read','can_insert','can_update'].some(k=>v[k]!==true)||['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb','rolinherit','rolreplication','has_membership','schema_create','excessive','identity_read','comparison_read','single_read','selection_access'].some(k=>v[k]!==false))throw Error('Unsafe document database role')
}
function createFixtureWorkspace({authorize,catalog,storage,list,malwareScan=null,now=Date.now}){
 const intake=createDocumentIntake({authorize,catalogForTenant:async t=>{if(t!==TENANT)throw Error('Wrong tenant');return catalog},storage})
 // NOT a malware scanner. The fixture is generated on this server and byte-for-byte matched.
 // No external or user-controlled file may use this test path.
 const scan=createDocumentScanner({catalogForTenant:async t=>{if(t!==TENANT)throw Error('Wrong tenant');return catalog},storage,scanBytes:async({bytes,sha256})=>bytes.equals(body)&&sha256===hash?'clean':'rejected'})
 const realScan=malwareScan&&createDocumentScanner({catalogForTenant:async t=>{if(t!==TENANT)throw Error('Wrong tenant');return catalog},storage,scanBytes:malwareScan})
 async function can(identity,kind,operation){
  if(identity.tenantId!==TENANT||!Object.hasOwn(FIXTURES,kind)||!await canAccessDocument({authorize,...identity,category:kind,operation}))throw Error('Not authorized')
  if(kind==='ccr'&&operation==='write'&&!await authorize({...identity,action:'unity.write'}))throw Error('Not authorized')
 }
 return async(identity,command={action:'list'})=>{
  if(identity.tenantId!==TENANT||identity.expiresAt<=now())throw Error('Not authorized')
  if(command.action==='list'){
   if(!await authorize({...identity,action:'documents.read'}))throw Error('Not authorized')
   const rows=await list(),visible=[]
   for(const row of rows){validateRecord(row);try{await can(identity,row.category,'read');visible.push({id:row.id,versionId:row.versionId,title:row.title,category:row.category,state:row.state})}catch{}}
   const allowed=[]
   for(const kind of Object.keys(FIXTURES)){try{await can(identity,kind,'write');allowed.push(kind)}catch{}}
   return {records:visible,allowed,scannerConfigured:!!realScan}
  }
  if(command.action==='create'||command.action==='upload'){
   const kind=command.category
   await can(identity,kind,'write')
   const uploaded=command.action==='upload'
   if(uploaded&&(!Buffer.isBuffer(command.bytes)||!command.bytes.equals(body)))throw Error('Only the downloaded synthetic PDF is accepted')
   // Bounded persistent synthetic records. Failed/pending versions count too.
   if((await list()).length>=12)throw Error('Synthetic fixture limit reached')
   const id=(uploaded?(realScan?SCAN_PREFIX:PREFIX+'upload-'):PREFIX)+randomUUID()
   const saved=validateRecord(await intake({...identity,id,title:FIXTURES[kind],category:kind,bytes:body}))
   const cleared=validateRecord(await (uploaded&&realScan?realScan:scan)({tenantId:TENANT,id,versionId:saved.versionId,signal:AbortSignal.timeout(25000)}))
   if(cleared.state!=='clean')throw Error('Fixture integrity failed')
   return {created:true}
  }
  if(command.action==='open'){
   if(!fixtureId(command.id)||!await authorize({...identity,action:'documents.read'}))throw Error('Not authorized')
   const row=validateRecord(await catalog.get(command.id,version(command.versionId)))
   if(row.id!==command.id||row.versionId!==command.versionId||row.state!=='clean')throw Error('Fixture unavailable')
   await can(identity,row.category,'read')
   const stream=await storage.openObject({key:objectKey(TENANT,row.id,row.versionId),signal:AbortSignal.timeout(15000)})
   let size=0;const chunks=[]
   for await(const b of stream){const part=Buffer.from(b);size+=part.length;if(size>body.length)throw Error('Fixture integrity failed');chunks.push(part)}
   const bytes=Buffer.concat(chunks)
   if(!bytes.equals(body)||identity.expiresAt<=now())throw Error('Fixture integrity failed')
   return {bytes}
  }
  throw Error('Unknown action')
 }
}
function createDocumentWorkspace(env,{load=()=>({...require('@aws-sdk/client-s3'),Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions,readRoles:require('../data/role-membership-repository.cjs').createRoleMembershipRepository,createMembershipCheck:require('./support-membership-probe.cjs').createMembershipCheck}),now=Date.now,logger=code=>console.info('CommunityPortal document workspace: '+code)}={}){
 if(env.PORTAL_SUPPORT_DOCUMENT_WORKSPACE!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_SUPPORT_DOCUMENT_STORAGE_ORIGIN!==ORIGIN||!env.PORTAL_SUPPORT_DOCUMENT_STORAGE_ACCESS_KEY||!env.PORTAL_SUPPORT_DOCUMENT_STORAGE_SECRET_KEY)throw Error('Development fixture configuration required')
 const {Pool,connectionOptions,readRoles,createMembershipCheck,S3Client,PutObjectCommand,GetObjectCommand}=load()
 if(typeof createMembershipCheck(env)!=='function')throw Error('Restricted membership required')
 const opts=connectionOptions(env,'PORTAL_SUPPORT_DOCUMENT_DATABASE_URL'),identityOpts=connectionOptions(env,'PORTAL_SUPPORT_IDENTITY_DATABASE_URL')
 if(opts.user!==ROLE||opts.database!=='communityportal_dev'||opts.host!==env.PORTAL_EXPECTED_DB_HOST||opts.ssl?.rejectUnauthorized!==true||identityOpts.user!=='communityportal_dev_identity_reader')throw Error('Restricted document and identity roles required')
 const client=new S3Client({endpoint:ORIGIN,region:'us-east-1',forcePathStyle:true,maxAttempts:1,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',credentials:{accessKeyId:env.PORTAL_SUPPORT_DOCUMENT_STORAGE_ACCESS_KEY,secretAccessKey:env.PORTAL_SUPPORT_DOCUMENT_STORAGE_SECRET_KEY}})
 const boundedClient={send:(command,options={})=>client.send(command,{...options,abortSignal:options.abortSignal?AbortSignal.any([options.abortSignal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})}
 const scanSocket=env.PORTAL_SUPPORT_DOCUMENT_CLAMD_SOCKET
 const malwareScan=scanSocket?require('./support-clamd.cjs').createClamdScan({socketPath:scanSocket}):null
 const storage=createPrivateS3Store({client:boundedClient,bucket:'uploads',PutObjectCommand,GetObjectCommand})
 let busy=false,pipeline=null
 const persistent=env.PORTAL_SUPPORT_DOCUMENT_REVIEW_PERSISTENCE==='yes'
 try{pipeline=require('./support-integrated-review.cjs').fromEnv(env)}catch{logger('pipeline_configuration_rejected')}
 const workspace=async(verified,command)=>{
  if(verified?.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||verified?.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(verified.expiresAt)||verified.expiresAt<=now()||busy)return null
  busy=true
  let docPool,identityPool,stage='database_role'
  function failed(code){try{logger(code)}catch{}return {unavailable:code}}
  function track(code,fn){return async(...args)=>{stage=code;return fn(...args)}}
  try{
   docPool=new Pool({...opts,max:1,application_name:'communityportal-documents-dev'})
   identityPool=new Pool({...identityOpts,max:1,application_name:'communityportal-doc-identity-dev'})
   docPool.on('error',()=>{});identityPool.on('error',()=>{})
   await verifyRuntime(docPool)
   stage='membership'
   const lookup=readRoles(identityPool),q={issuer:verified.issuer,subject:verified.subject}
   const snap=await lookup({...q,tenantId:TENANT})
   if(!snap?.member||!snap.policy||await lookup({...q,tenantId:OTHER})!==null)return failed('membership')
   const actor=Object.freeze({id:snap.member.actorId}),identity={actor,tenantId:TENANT,expiresAt:verified.expiresAt}
   const access=createRoleAccess({now,currentMembership:async i=>{
    if(i.actor!==actor||i.tenantId!==TENANT)return null
    const current=await lookup({...q,tenantId:TENANT})
    return current?.member?{...current.member,sessionExpiresAt:verified.expiresAt}:null
   },readPolicy:async t=>t===TENANT?(await lookup({...q,tenantId:TENANT}))?.policy:null,
   checkFeature:async i=>i.tenantId===TENANT&&['documents.read','documents.write','documents.governance.read','documents.governance.write','documents.finance.read','documents.finance.write','unity.write'].includes(i.action),checkScope:async()=>false})
   const original=createDocumentCatalog({pool:docPool,tenantId:TENANT})
   const catalog={tenantId:TENANT,reserve:track('catalog_reserve',original.reserve),markStored:track('catalog_update',original.markStored),get:track('catalog_read',original.get),recordScan:track('catalog_update',original.recordScan)}
   const trackedStorage={putImmutable:track('storage_write',storage.putImmutable),openObject:track('storage_read',storage.openObject)}
   async function list(){
    stage='catalog_list'
    const c=await docPool.connect()
    try{await c.query('BEGIN READ ONLY');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[TENANT])
     const r=await c.query(`SELECT tenant_id AS "tenantId",document_id AS id,version_id AS "versionId",title,category,state,sha256,size_bytes AS "sizeBytes" FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id LIKE 'synthetic-doc-%' ORDER BY created_at DESC LIMIT 13`,[TENANT])
     await c.query('COMMIT');return r.rows
    }catch(e){try{await c.query('ROLLBACK')}catch{}throw e}finally{c.release()}
   }
   stage='authorization'
   let drafts=null
   if(persistent&&['pipeline','pipeline-status'].includes(command?.action)){
    if(!pipeline)return failed('workspace')
    const r=await docPool.query(`SELECT relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) AS owner,
     has_table_privilege(current_user,oid,'SELECT') AS readable,
     has_table_privilege(current_user,oid,'INSERT') AS insertable,
     has_column_privilege(current_user,oid,'state','UPDATE') AS can_update,
     has_table_privilege(current_user,oid,'DELETE,TRUNCATE,REFERENCES,TRIGGER') AS excessive
     FROM pg_class WHERE oid='public.communityportal_dev_review_drafts'::regclass`)
    const v=r.rows[0]
    if(r.rows.length!==1||v.owner===ROLE||!v.relrowsecurity||!v.relforcerowsecurity||!v.readable||!v.insertable||!v.can_update||v.excessive!==false)return failed('workspace')
    drafts=require('./support-review-drafts.cjs').createDraftStore({pool:docPool,identity,authorize:access.authorize,now})
    if(command.action==='pipeline-status'){
     const states={}
     for(const mode of ['single','comparison']){
      const state=await drafts.read(mode)
      if(state.state==='verified')for(const d of state.result.documents){
       const row=await original.getCleanCovenant(d.id,d.versionId)
       if(row.sha256!==d.sha256||row.title!==d.title)throw Error('Stored draft source unavailable')
      }
      states[mode]=state
     }
     return {states}
    }
   }
   if(command?.action==='pipeline'){
    if(!pipeline)return failed('workspace')
    const count=async()=>{
     const c=await docPool.connect()
     try{await c.query('BEGIN READ ONLY');await c.query("SELECT set_config('portal.tenant_id',$1,true)",[TENANT])
      const r=await c.query("SELECT count(*)::int AS n FROM public.communityportal_document_versions WHERE tenant_id=$1 AND document_id LIKE 'review-fixture-%'",[TENANT])
      await c.query('COMMIT');if(!Number.isSafeInteger(r.rows[0]?.n))throw Error('Invalid count');return r.rows[0].n
     }catch(error){try{await c.query('ROLLBACK')}catch{}throw error}finally{c.release()}
    }
    // Persistence mode must reuse previously scanned, exact known fixtures; never allocate a ninth document.
    const reuse=drafts?async f=>{
     const c=await docPool.connect()
     try{
      await c.query('BEGIN READ ONLY')
      await c.query("SELECT set_config('portal.tenant_id',$1,true)",[TENANT])
      const r=await c.query(`SELECT document_id AS id,version_id AS "versionId" FROM public.communityportal_document_versions
       WHERE tenant_id=$1 AND category='ccr' AND state='clean' AND document_id LIKE $2 AND title=$3 AND sha256=$4 AND size_bytes=$5
       ORDER BY created_at DESC,document_id,version_id LIMIT 1`,[TENANT,'review-fixture-'+f.id+'-%',f.title,f.sha256,f.sizeBytes])
      await c.query('COMMIT')
      if(r.rows.length!==1)throw Error('Verified fixture unavailable')
      return r.rows[0]
     }catch(error){try{await c.query('ROLLBACK')}catch{}throw error}finally{c.release()}
    }:null
    let claim=null
    try{
     if(drafts){
      claim=await drafts.claim(command.mode)
      if(!claim)return {unavailable:'workspace',pipelineStage:'workspace'}
     }
     const result=await pipeline({identity,catalog,storage:trackedStorage,authorize:access.authorize,count,mode:command.mode,reuse:reuse?async f=>{const ref=await reuse(f);return original.getCleanCovenant(ref.id,ref.versionId)}:null})
     if(drafts)await drafts.finish(command.mode,claim,result)
     return result
    }
    catch(error){if(drafts&&claim)try{await drafts.finish(command.mode,claim,null)}catch{}const code=['authorization','storage','render','scan','claude','limit'].includes(error?.pipelineStage)?error.pipelineStage:'workspace';try{logger('pipeline_failed_'+code)}catch{}return {unavailable:'workspace',pipelineStage:code}}
   }
   return await createFixtureWorkspace({authorize:track('authorization',access.authorize),catalog,storage:trackedStorage,list,malwareScan:malwareScan?track('scanner',malwareScan):null,now})(identity,command)
  }catch(error){return failed(failureCode(stage,error))}finally{
   await Promise.allSettled([docPool?.end(),identityPool?.end()]);busy=false
  }
 }
 workspace.pipelineEnabled=!!pipeline
 workspace.pipelinePersistence=persistent
 return workspace
}
function renderWorkspace(data,csrf){
 if(!data||data.unavailable||!Array.isArray(data.allowed)||!Array.isArray(data.records)){
  const code=Object.hasOwn(FAILURE,data?.unavailable)?data.unavailable:'workspace'
  return '<p>Document workspace unavailable. '+FAILURE[code]+'</p><p>Development diagnostic: '+code+'. No real documents or AI used.</p><a href="/admin/documents">Retry workspace</a> <a href="/session">Return</a>'
 }
 const options=data.allowed.map(k=>'<option value="'+e(k)+'">'+e(FIXTURES[k])+'</option>').join('')
 const form=options?'<form method="post" action="/admin/documents"><input type="hidden" name="csrf" value="'+e(csrf)+'"><label>Sample document <select name="category">'+options+'</select></label> <button>Create and verify synthetic PDF</button></form>':''
 const upload=options?'<h2>Upload a test PDF</h2><p>Download the verified synthetic PDF below, then upload that exact file. Other files are rejected before storage.</p><form method="post" action="/admin/documents/upload" enctype="multipart/form-data"><input type="hidden" name="csrf" value="'+e(csrf)+'"><label>Category <select name="category">'+options+'</select></label><p><label>PDF <input type="file" name="pdf" accept="application/pdf,.pdf" required></label></p><button>Upload and verify test PDF</button></form>':''
 const scanStatus=data.scannerConfigured?'Local malware scanner configured; only new browser uploads can use it.':'Malware scanner not connected. Test PDFs are checked for exact fixture integrity only.'
 const rows=data.records.map(r=>'<li><strong>'+e(r.title)+'</strong> — '+e(r.state==='clean'?(r.id.startsWith(SCAN_PREFIX)?'Fixture and scanner verified':'Fixture verified'):r.state==='scan_pending'?'Quarantined — scan pending':r.state)+' '+(r.state==='clean'?'<a href="/admin/documents/file/'+e(r.id)+'/'+e(r.versionId)+'">Review PDF</a> <a href="/admin/documents/file/'+e(r.id)+'/'+e(r.versionId)+'?download=1">Download</a>':'')+'</li>').join('')
 return '<p>Development fixtures only. The server generates known PDFs, stores immutable versions privately, and compares retrieved bytes. This is not malware scanning; real uploads and AI are disabled.</p>'+form+upload+'<p>'+scanStatus+'</p><h2>Test document library</h2>'+(rows?'<ul>'+rows+'</ul>':'<p>No test documents yet.</p>')+'<a href="/session">Return</a>'
}
module.exports={createDocumentWorkspace,createFixtureWorkspace,renderWorkspace,verifyRuntime,failureCode}
