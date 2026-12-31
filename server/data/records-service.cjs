// Trusted non-CC&R records service. No localStorage or public objects.
const {randomUUID,createHash}=require('node:crypto')
const {CATEGORIES,category,canAccessDocument}=require('./document-categories.cjs')
const {MAX_UPLOAD,validId,version,metadata}=require('./document-catalog.cjs')
const {objectKey}=require('./stored-covenants.cjs')
const RECORD_CATEGORIES=Object.freeze(Object.keys(CATEGORIES).filter(c=>c!=='ccr'))
function recordCategory(value){if(!RECORD_CATEGORIES.includes(value))throw Error('Invalid records category');return category(value)}
function scope({actor,tenantId}){if(!actor||!validId(tenantId))throw Error('Secure membership required')}
function project(row,tenantId){
 if(!row||row.tenantId!==tenantId||!validId(row.id)||!['upload_pending','scan_pending','clean','rejected'].includes(row.state))throw Error('Record unavailable')
 version(row.versionId);recordCategory(row.category);metadata(row)
 const createdAt=row.createdAt?new Date(row.createdAt):null
 return {id:row.id,versionId:row.versionId,title:row.title,category:row.category,sizeBytes:row.sizeBytes,state:row.state,createdAt:createdAt&&!Number.isNaN(createdAt.getTime())?createdAt.toISOString():null}
}
function createRecordsService({authorize,catalogForTenant,storage,intake,audit}){
 if([authorize,catalogForTenant,storage?.openObject,intake,audit].some(f=>typeof f!=='function'))throw Error('Trusted records dependencies required')
 async function can(identity,kind,operation){return canAccessDocument({authorize,...identity,category:kind,operation})}
 async function catalog(identity){const c=await catalogForTenant(identity.tenantId);if(c?.tenantId!==identity.tenantId)throw Error('Tenant placement mismatch');return c}
 async function capabilities(identity){
  scope(identity)
  const read=[],write=[]
  for(const kind of RECORD_CATEGORIES){
   if(await can(identity,kind,'read'))read.push(kind)
   if(await can(identity,kind,'write'))write.push(kind)
  }
  return {read,write}
 }
 return {
  capabilities,
  async list(identity,{category:filter='',search='',offset=0,limit=50}={}){
   scope(identity);if(filter)recordCategory(filter)
   if(typeof search!=='string'||search.length>200||!Number.isSafeInteger(offset)||offset<0||offset>100000||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('Invalid records filter')
   const access=await capabilities(identity);if(!access.read.length&&!access.write.length)throw Error('Not authorized')
   const categories=filter?access.read.filter(c=>c===filter):access.read
   await audit({...identity,action:'records.list'})
   const rows=categories.length?await (await catalog(identity)).listRecords(categories,{offset,limit,search}):[]
   if(!Array.isArray(rows)||rows.length>limit||rows.some(r=>!categories.includes(r.category)))throw Error('Records scope mismatch')
   return {records:rows.map(r=>project(r,identity.tenantId)),readCategories:access.read,writeCategories:access.write}
  },
  async upload(identity,{title,category:kind,bytes}){
   scope(identity);recordCategory(kind)
   if(!await can(identity,kind,'write'))throw Error('Not authorized')
   if(typeof title!=='string'||!title.trim()||title.length>300||/[\x00-\x1f\x7f]/.test(title))throw Error('Enter a valid title')
   if(!Buffer.isBuffer(bytes)||bytes.length<5||bytes.length>MAX_UPLOAD||bytes.subarray(0,5).toString()!=='%PDF-')throw Error('PDF up to 12 MiB required')
   const id=randomUUID()
   await audit({...identity,action:'records.upload',documentId:id,category:kind})
   const row=await intake({...identity,id,title:title.trim(),category:kind,bytes})
   if(row.id!==id||row.category!==kind||row.state!=='scan_pending')throw Error('Invalid intake state')
   return project(row,identity.tenantId)
  },
  async open(identity,{id,versionId,operation='review'}){
   scope(identity)
   if(!validId(id)||!['review','download'].includes(operation))throw Error('Record unavailable')
   version(versionId)
   if(!await authorize({...identity,action:'documents.read'}))throw Error('Not authorized')
   const row=await (await catalog(identity)).get(id,versionId)
   recordCategory(row.category)
   if(row.tenantId!==identity.tenantId||row.id!==id||row.versionId!==versionId||row.state!=='clean'||!await can(identity,row.category,'read'))throw Error('Record unavailable')
   const record=project(row,identity.tenantId)
   const signal=AbortSignal.timeout(30000)
   const stream=await storage.openObject({key:objectKey(identity.tenantId,id,versionId),signal})
   const chunks=[];let size=0
   for await(const part of stream){signal.throwIfAborted();const chunk=Buffer.from(part);size+=chunk.length;if(size>row.sizeBytes||size>MAX_UPLOAD)throw Error('Record integrity mismatch');chunks.push(chunk)}
   const bytes=Buffer.concat(chunks)
   if(size!==row.sizeBytes||bytes.subarray(0,5).toString()!=='%PDF-'||createHash('sha256').update(bytes).digest('hex')!==row.sha256)throw Error('Record integrity mismatch')
   await audit({...identity,action:'records.'+operation,documentId:id,versionId,category:row.category})
   return {record,bytes}
  }
 }
}
module.exports={createRecordsService,RECORD_CATEGORIES}
