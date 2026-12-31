// One bounded, server-side synthetic test. Never accepts uploads, request URLs or caller storage keys.
const {createHash}=require('node:crypto')
const pathPattern=/^\/uploads\/tenants\/synthetic-storage-probe\/documents\/probe\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.pdf$/
function syntheticPdf(){
 const content='BT /F1 12 Tf 40 700 Td (CommunityPortal synthetic storage test only.) Tj ET'
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream']
 let pdf='%PDF-1.4\n';const offsets=[0]
 for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=Buffer.byteLength(pdf)
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'
 return Buffer.from(pdf)
}
function createDocumentStorageCheck(e,{fetchImpl=fetch,now=Date.now,logger=code=>console.info('CommunityPortal storage probe: '+code)}={}){
 if(e.PORTAL_SUPPORT_STORAGE_PROBE!=='yes')return null
 if(e.PORTAL_SUPPORT_DEV_ONLY!=='yes'||e.PORTAL_DB_ENV!=='development'||e.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||e.PORTAL_SUPPORT_SESSION_TEST!=='yes'||e.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes')throw Error('Development storage check only')
 const origin=new URL(e.PORTAL_SUPPORT_STORAGE_PROBE_ORIGIN)
 if(origin.protocol!=='https:'||!/^br-[a-z0-9-]+\.storage\.c-17\.us-east-1\.aws\.neon\.tech$/.test(origin.hostname)||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password||origin.port)throw Error('Invalid storage origin')
 const put=new URL(e.PORTAL_SUPPORT_STORAGE_PROBE_PUT),get=new URL(e.PORTAL_SUPPORT_STORAGE_PROBE_GET)
 for(const u of [put,get])if(u.origin!==origin.origin||u.hash||u.username||u.password||!pathPattern.test(u.pathname)||!u.searchParams.get('X-Amz-Signature'))throw Error('Invalid signed probe URL')
 if(put.pathname!==get.pathname)throw Error('Probe key mismatch')
 const body=syntheticPdf()
 const log=code=>{try{logger(code)}catch{}}
 const hash=b=>createHash('sha256').update(b).digest('hex')
 let status=null
 async function run(){
  let stage='anonymous'
  try{
   // Test privacy after the object exists; no response content is logged.
   stage='upload'
   const upload=()=>fetchImpl(put.href,{method:'PUT',headers:{'Content-Type':'application/pdf','If-None-Match':'*'},body,redirect:'error',signal:AbortSignal.timeout(12000)})
   const first=await upload()
   await first.body?.cancel().catch(()=>{})
   if(!first.ok&&![409,412].includes(first.status))throw Error('Upload rejected')
   stage='overwrite'
   const second=await upload()
   const overwriteDenied=[409,412].includes(second.status)
   await second.body?.cancel().catch(()=>{})
   stage='download'
   const r=await fetchImpl(get.href,{redirect:'error',signal:AbortSignal.timeout(12000)})
   if(!r.ok||!r.body)throw Error('Download unavailable')
   const parts=[];let length=0
   for await(const chunk of r.body){length+=chunk.length;if(length>body.length)throw Error('Unexpected size');parts.push(Buffer.from(chunk))}
   if(length!==body.length||hash(Buffer.concat(parts))!==hash(body))throw Error('Integrity mismatch')
   stage='anonymous'
   const anonymous=await fetchImpl(origin.origin+get.pathname,{redirect:'error',signal:AbortSignal.timeout(12000)})
   const privateRead=[401,403,404].includes(anonymous.status)
   await anonymous.body?.cancel().catch(()=>{})
   status={upload:true,integrity:true,overwriteDenied,privateRead,syntheticOnly:true}
   log(overwriteDenied&&privateRead?'verified':'protection_unverified')
  }catch{log('failed_'+stage)}
 }
 // No app request can start or repeat a write. Signed credentials expire soon.
 const pending=run()
 return async identity=>{
  if(identity?.issuer!==e.PORTAL_SUPPORT_TOKEN_ISSUER||identity?.subject!==e.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now())return null
  await pending
  return status&&identity.expiresAt>now()?{...status}:null
 }
}
module.exports={createDocumentStorageCheck,syntheticPdf}
