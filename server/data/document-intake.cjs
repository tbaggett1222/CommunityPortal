// Server-only intake and scanner interfaces. No browser-facing endpoint, provider or AI invocation.
const {createHash}=require('node:crypto')
const {metadata,MAX_UPLOAD,validId,version}=require('./document-catalog.cjs')
const {objectKey}=require('./stored-covenants.cjs')
const {category:validateCategory,canAccessDocument}=require('./document-categories.cjs')
function digest(bytes){return createHash('sha256').update(bytes).digest('hex')}
function pdf(bytes){if(!Buffer.isBuffer(bytes)||bytes.length<5||bytes.length>MAX_UPLOAD||bytes.subarray(0,5).toString()!=='%PDF-')throw Error('Expected PDF up to 12 MiB');return bytes}
async function verifiedBytes(stream,row){
 const parts=[];let size=0
 for await(const part of stream){const buf=Buffer.from(part);size+=buf.length;if(size>row.sizeBytes||size>MAX_UPLOAD)throw Error('Object size mismatch');parts.push(buf)}
 const bytes=pdf(Buffer.concat(parts));if(size!==row.sizeBytes||digest(bytes)!==row.sha256)throw Error('Object integrity mismatch');return bytes
}
function createDocumentIntake({authorize,catalogForTenant,storage}){
 if([authorize,catalogForTenant,storage?.putImmutable].some(x=>typeof x!=='function'))throw Error('Trusted intake dependencies required')
 return async ({actor,tenantId,id,title,bytes,category="ccr"})=>{
  validateCategory(category)
  if(!actor||!validId(tenantId)||(category==='ccr'?!await authorize({actor,tenantId,action:'unity.write'}):!await canAccessDocument({authorize,actor,tenantId,category,operation:'write'})))throw Error('Not authorized')
  const body=Buffer.from(pdf(bytes)),m=metadata({id,title,sizeBytes:body.length,sha256:digest(body),category})
  const catalog=await catalogForTenant(tenantId)
  if(catalog.tenantId!==tenantId)throw Error('Tenant placement mismatch')
  const row=await catalog.reserve(m)
  if(row.tenantId!==tenantId||row.id!==id||row.sha256!==m.sha256||row.sizeBytes!==m.sizeBytes||row.state!=='upload_pending'||row.category!==category)throw Error('Invalid reservation')
  const v=version(row.versionId)
  await storage.putImmutable({key:objectKey(tenantId,id,v),body,mediaType:'application/pdf'})
  return catalog.markStored(id,v)
 }
}
// Trusted scanner worker only: a real malware scanner must return a verdict on the exact bytes.
// Scanner unavailability, integrity mismatch or timeout leave the version quarantined.
function createDocumentScanner({catalogForTenant,storage,scanBytes}){
 if([catalogForTenant,storage?.openObject,scanBytes].some(x=>typeof x!=='function'))throw Error('Trusted scanning dependencies required')
 return async ({tenantId,id,versionId,signal})=>{
  if(!validId(tenantId)||!validId(id))throw Error('Invalid scope')
  const catalog=await catalogForTenant(tenantId)
  if(catalog.tenantId!==tenantId)throw Error('Tenant placement mismatch')
  const row=await catalog.get(id,version(versionId))
  if(row.tenantId!==tenantId||row.id!==id||row.versionId!==versionId||row.state!=='scan_pending')throw Error('Document not pending scan')
  const bytes=await verifiedBytes(await storage.openObject({key:objectKey(tenantId,id,versionId),signal}),row)
  const verdict=await scanBytes({bytes,signal,sha256:row.sha256})
  if(!['clean','rejected'].includes(verdict))throw Error('Scan inconclusive')
  return catalog.recordScan(id,versionId,verdict)
 }
}
// Inject the AWS SDK commands from a trusted server deployment (S3-compatible, private bucket).
function createPrivateS3Store({client,bucket,PutObjectCommand,GetObjectCommand}){
 if(typeof client?.send!=='function'||typeof bucket!=='string'||!bucket||typeof PutObjectCommand!=='function'||typeof GetObjectCommand!=='function')throw Error('Private storage configuration required')
 function key(k){if(typeof k!=='string'||!/^tenants\/[A-Za-z0-9_-]{1,60}\/[a-z]+\/[A-Za-z0-9_-]{1,60}\/[a-f0-9-]{36}\.pdf$/.test(k)||k.split('/')[2]!=='documents')throw Error('Invalid storage key');return k}
 return {
  async putImmutable({key:k,body,mediaType}){if(mediaType!=='application/pdf')throw Error('Invalid media type');pdf(body);await client.send(new PutObjectCommand({Bucket:bucket,Key:key(k),Body:body,ContentType:mediaType,IfNoneMatch:'*'}))},
  async openObject({key:k,signal}){const response=await client.send(new GetObjectCommand({Bucket:bucket,Key:key(k)}),{abortSignal:signal});if(!response.Body||typeof response.Body[Symbol.asyncIterator]!=='function')throw Error('Invalid private object');return response.Body}
 }
}
module.exports={createDocumentIntake,createDocumentScanner,createPrivateS3Store}
