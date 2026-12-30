// Secure frontend adapter. The host supplies trusted deployment origins and a
// verified session source. Never derive these values from legacy local storage,
// resident names, editable URLs, or query parameters.
const tenant=/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
const provider=/^[a-z][a-z0-9_-]{1,39}$/
const model=/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/
const token=/^[A-Za-z0-9._~+\/=-]{1,8192}$/
const modes=['standard','byok','platform']
export const SUPPORT_TOPICS=Object.freeze([
 ['database','Database & backup'],['documents','Documents & OCR'],
 ['analysis','CC&R analysis'],['ai','AI provider configuration'],
 ['community','Community administration'],['security','Security & escalation'],
 ['architecture','Platform architecture']
].map(Object.freeze))
const validVersion=v=>Number.isInteger(v)&&v>=0&&v<2147483647
const cents=v=>Number.isInteger(v)&&v>=0&&v<=2147483647
const isString=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max
const safeModel=v=>typeof v==='string'&&model.test(v)&&!/^(sk-|AIza|xai-|Bearer)/i.test(v)
const safeProvider=v=>typeof v==='string'&&provider.test(v)
const message='Secure support request unavailable. Check the session, permissions and saved settings.'
function httpsOrigin(value){
 const u=new URL(value)
 if(u.protocol!=='https:'||u.origin!==value||u.username||u.password||/(?:^|\.)neon\.(?:tech|com)$/i.test(u.hostname))throw Error('Invalid secure support origin')
 return u.origin
}
function settings(v){
 if(!v||!modes.includes(v.mode)||!cents(v.monthlyBudgetCents))throw Error(message)
 if(v.mode==='standard'?v.provider!==null||v.model!==null||v.monthlyBudgetCents!==0:!safeProvider(v.provider)||!safeModel(v.model)||v.monthlyBudgetCents===0)throw Error(message)
 return {mode:v.mode,provider:v.provider,model:v.model,monthlyBudgetCents:v.monthlyBudgetCents}
}
function config(v){
 if(!validVersion(v?.version)||!Array.isArray(v.options)||v.options.length>100||!cents(v.maxMonthlyBudgetCents))throw Error(message)
 return {version:v.version,settings:settings(v.settings),options:v.options.map(o=>{
  if(!safeProvider(o?.provider)||!safeModel(o.model)||!Array.isArray(o.billing)||!o.billing.length||o.billing.some(b=>!['byok','platform'].includes(b)))throw Error(message)
  return {provider:o.provider,model:o.model,billing:[...new Set(o.billing)]}
 }),maxMonthlyBudgetCents:v.maxMonthlyBudgetCents,generationEnabled:v.generationEnabled===true}
}
function result(v){
 if(v?.advisoryOnly!==true||!['ready_for_review','incomplete'].includes(v.status)||!Array.isArray(v.reports)||v.reports.length>2)throw Error(message)
 const findings=v.reports.flatMap(report=>{
  if(report.status!=='ok')return []
  if(!Array.isArray(report.findings)||report.findings.length>150)throw Error(message)
  return report.findings.map(f=>{
   if(!isString(f?.topic,300)||!isString(f.analysis,6000)||!Array.isArray(f.evidence)||f.evidence.length>30)throw Error(message)
   return {topic:f.topic,analysis:f.analysis,evidence:f.evidence.map(e=>{
    if(!isString(e?.quote,3000)||!isString(e.document,300)||!isString(e.section,300)||!Number.isSafeInteger(e.page)||e.page<1)throw Error(message)
    return {quote:e.quote,document:e.document,section:e.section,page:e.page}
   })}
  })
 })
 return {status:v.status,findings,advisoryOnly:true}
}
async function readJson(response){
 if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error(message)
 const reader=response.body.getReader(),parts=[];let size=0
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>524288)throw Error(message);parts.push(value)}}
 finally{await reader.cancel().catch(()=>{})}
 const bytes=new Uint8Array(size);let offset=0
 for(const part of parts){bytes.set(part,offset);offset+=part.length}
 return JSON.parse(new TextDecoder().decode(bytes))
}
export function createSupportApi({apiOrigin,frontendOrigin,tenantId,sessionId,getSession,fetchImpl=globalThis.fetch}){
 const base=httpsOrigin(apiOrigin),origin=httpsOrigin(frontendOrigin)
 if(origin==='https://tbaggett1222.github.io'||(globalThis.location&&globalThis.location.origin!==origin))throw Error('Separate secure frontend required')
 if(typeof tenantId!=='string'||!tenant.test(tenantId)||!isString(sessionId,200)||typeof getSession!=='function'||typeof fetchImpl!=='function')throw Error('Verified session required')
 let disposed=false
 const active=new Set()
 async function session(){
  const s=await getSession()
  if(disposed||s?.sessionId!==sessionId||s?.tenantId!==tenantId||typeof s.accessToken!=='string'||!token.test(s.accessToken))throw Error(message)
  return s
 }
 async function call(path,data,parse){
  const controller=new AbortController()
  if(disposed)throw Error(message)
  active.add(controller)
  const timer=setTimeout(()=>controller.abort(),110000)
  try{
   const s=await session()
   if(controller.signal.aborted)throw Error(message)
   const headers={Authorization:'Bearer '+s.accessToken,'X-Portal-Tenant':tenantId,Accept:'application/json'}
   if(data!==undefined){headers['Content-Type']='application/json';headers['X-Portal-Support']='1'}
   const response=await fetchImpl(base+'/api/administration-support'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal})
   const value=await readJson(response)
   // Do not deliver a response after switching HOA, logout, dispose or stale session.
   await session()
   if(controller.signal.aborted)throw Error(message)
   return parse(value)
  }catch{throw Error(message)}
  finally{clearTimeout(timer);active.delete(controller)}
 }
 return Object.freeze({
  dispose(){disposed=true;for(const c of active)c.abort();active.clear()},
  getConfig:()=>call('/config',undefined,config),
  saveConfig:({settings:value,expectedVersion})=>{
   if(!validVersion(expectedVersion))throw Error(message)
   return call('/config',{settings:settings(value),expectedVersion},v=>{
    if(v?.version!==expectedVersion+1)throw Error(message)
    return {version:v.version,settings:settings(v.settings)}
   })
  },
  replaceCredential:({provider,apiKey})=>{
   if(!safeProvider(provider)||typeof apiKey!=='string'||apiKey.length<16||apiKey.length>4096||/[^\x21-\x7e]/.test(apiKey))throw Error(message)
   return call('/credential',{provider,apiKey},v=>{if(v?.status!=='saved')throw Error(message);return {status:'saved'}})
  },
  removeCredential:({provider})=>{
   if(!safeProvider(provider))throw Error(message)
   return call('/credential/remove',{provider},v=>{if(v?.status!=='removed')throw Error(message);return {status:'removed'}})
  },
  testConnection:({expectedVersion})=>{
   if(!validVersion(expectedVersion))throw Error(message)
   return call('/connection',{expectedVersion},v=>{
    if(!['metadata_visible','credential_unavailable','access_denied','model_not_found','rate_limited','provider_unavailable','unsupported','unverified_response','generation_not_listed'].includes(v?.status))throw Error(message)
    return {status:v.status}
   })
  },
  run:({topic,approvedProvider,expectedVersion})=>{
   if(!SUPPORT_TOPICS.some(([id])=>id===topic)||!safeProvider(approvedProvider)||!validVersion(expectedVersion))throw Error(message)
   return call('/run',{topic,approvedProvider,expectedVersion},result)
  }
 })
}
