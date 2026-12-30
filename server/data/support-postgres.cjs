// Unmounted support-only persistence. Supply a restricted trusted pg pool.
// No browser database URLs, role claims, provider secrets or pricing accepted here.
const crypto = require('node:crypto')
const {tenantPattern}=require('../security/tenant-access.cjs')
const providerPattern=/^[a-z][a-z0-9_-]{1,39}$/
const modelPattern=/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,199}$/
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const cents=v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647
const version=v=>Number.isInteger(v)&&v>=0&&v<2147483647
function validTenant(v){return typeof v==='string'&&tenantPattern.test(v)}
function validRoute(r){return r&&['byok','platform'].includes(r.billing)&&typeof r.provider==='string'&&providerPattern.test(r.provider)&&typeof r.model==='string'&&modelPattern.test(r.model)}
function checkedSettings(s){
 if(!s||typeof s!=='object'||Object.keys(s).length!==4||!['mode','provider','model','monthlyBudgetCents'].every(k=>Object.hasOwn(s,k)))throw Error('Invalid support settings')
 if(s.mode==='standard'?s.provider!==null||s.model!==null||s.monthlyBudgetCents!==0:!validRoute({billing:s.mode,provider:s.provider,model:s.model})||!cents(s.monthlyBudgetCents))throw Error('Invalid support settings')
 return {mode:s.mode,provider:s.provider,model:s.model,monthlyBudgetCents:s.monthlyBudgetCents}
}
function createSupportPostgres({pool,quoteMaxCents}){
 if(typeof pool?.connect!=='function'||typeof quoteMaxCents!=='function')throw Error('Trusted support persistence required')
 async function tx(tenantId,work){
  if(!validTenant(tenantId))throw Error('Invalid support tenant')
  const c=await pool.connect()
  let discard=false
  try{
   await c.query('BEGIN ISOLATION LEVEL READ COMMITTED')
   await c.query("SELECT set_config('portal.tenant_id', $1, true)",[tenantId])
   const result=await work(c);await c.query('COMMIT');return result
  }catch{try{await c.query('ROLLBACK')}catch{discard=true}throw Error('Support persistence unavailable')}
  finally{c.release(discard?true:undefined)}
 }
 function usageCounts(value){
  const out={}
  for(const key of ['input_tokens','output_tokens','total_tokens','prompt_tokens','completion_tokens','promptTokenCount','candidatesTokenCount','totalTokenCount','thoughtsTokenCount','reasoning_tokens']){
   const n=value?.[key]
   if(Number.isSafeInteger(n)&&n>=0&&n<=2147483647)out[key]=n
  }
  return out
 }
 function repositoryForTenant(tenantId){
  if(!validTenant(tenantId))throw Error('Invalid support tenant')
  return {
   getSettings:()=>tx(tenantId,async c=>(await c.query('SELECT version, settings FROM public.communityportal_support_settings WHERE tenant_id = $1',[tenantId])).rows[0]||null),
   saveSettings:(settings,expectedVersion)=>{
    const clean=checkedSettings(settings)
    if(!version(expectedVersion))throw Error('Invalid support version')
    return tx(tenantId,async c=>{
     const result=expectedVersion===0
      ?await c.query('INSERT INTO public.communityportal_support_settings (tenant_id,version,settings) VALUES ($1,1,$2::jsonb) ON CONFLICT DO NOTHING RETURNING version',[tenantId,JSON.stringify(clean)])
      :await c.query('UPDATE public.communityportal_support_settings SET version=version+1, settings=$2::jsonb WHERE tenant_id=$1 AND version=$3 RETURNING version',[tenantId,JSON.stringify(clean),expectedVersion])
     if(result.rows[0]?.version!==expectedVersion+1)throw Error('Support settings conflict')
     return result.rows[0].version
    })
   },
   appendReport:report=>{
    if(!report||report.task!=='administration_support'||report.advisoryOnly!==true||!validRoute(report.route)||!Array.isArray(report.reports))throw Error('Invalid support report')
    // Only parsed advisory findings, fixed metadata and allowlisted numeric usage.
    const clean={task:report.task,advisoryOnly:true,topic:report.topic,route:{provider:report.route.provider,model:report.route.model,billing:report.route.billing},settingsVersion:report.settingsVersion,status:report.status,generatedAt:report.generatedAt,sourceDigest:report.sourceDigest,reports:report.reports.map(r=>({provider:report.route.provider,model:report.route.model,status:r.status,findings:r.findings,usage:usageCounts(r.usage)}))}
    const json=JSON.stringify(clean)
    if(Buffer.byteLength(json)>524288)throw Error('Support report too large')
    const id=crypto.randomUUID()
    return tx(tenantId,async c=>{await c.query('INSERT INTO public.communityportal_support_reports (tenant_id,report_id,report) VALUES ($1,$2,$3::jsonb)',[tenantId,id,json]);return id})
   }
  }
 }
 // Existing AES-GCM primitive supplies an authenticated, purpose-scoped envelope.
 // This repository accepts BYOK only; platform credentials must use an independent
 // operator-owned secret manager, never a tenant's database.
 function credentialAddress(id){
  let a
  try{a=JSON.parse(id)}catch{throw Error('Invalid credential address')}
  if(!Array.isArray(a)||a.length!==4||a[0]!=='administration_support'||a[1]!=='byok'||!validTenant(a[2])||typeof a[3]!=='string'||!providerPattern.test(a[3])||JSON.stringify(a)!==id)throw Error('Invalid credential address')
  return [a[2],a[3]]
 }
 function envelope(e){
  const b64=(v,length)=>typeof v==='string'&&v.length<=5500&&Buffer.from(v,'base64').toString('base64')===v&&(length===undefined?Buffer.from(v,'base64').length>=16&&Buffer.from(v,'base64').length<=4096:Buffer.from(v,'base64').length===length)
  if(!e||Object.keys(e).length!==4||e.version!==1||!b64(e.iv,12)||!b64(e.tag,16)||!b64(e.ciphertext))throw Error('Invalid encrypted support credential')
  return {version:1,iv:e.iv,tag:e.tag,ciphertext:e.ciphertext}
 }
 const credentialRepository={
  get(id){const [t,p]=credentialAddress(id);return tx(t,async c=>{const row=(await c.query('SELECT envelope FROM public.communityportal_support_credentials WHERE tenant_id=$1 AND provider=$2',[t,p])).rows[0];return row?envelope(row.envelope):null})},
  put(id,value){const [t,p]=credentialAddress(id),data=JSON.stringify(envelope(value));return tx(t,async c=>{await c.query('INSERT INTO public.communityportal_support_credentials (tenant_id,provider,envelope) VALUES ($1,$2,$3::jsonb) ON CONFLICT (tenant_id,provider) DO UPDATE SET envelope=EXCLUDED.envelope,updated_at=now()',[t,p,data])})},
  remove(id){const [t,p]=credentialAddress(id);return tx(t,async c=>{await c.query('DELETE FROM public.communityportal_support_credentials WHERE tenant_id=$1 AND provider=$2',[t,p])})}
 }
 async function reserveBudget({tenantId,purpose,route,monthlyBudgetCents,maxOutputTokens,inputCharacters}){
  if(!validTenant(tenantId)||purpose!=='administration_support'||!validRoute(route)||!cents(monthlyBudgetCents)||!Number.isInteger(maxOutputTokens)||maxOutputTokens<256||maxOutputTokens>2048||!Number.isInteger(inputCharacters)||inputCharacters<1||inputCharacters>300000)return null
  // Platform spend is intentionally blocked until a global payer ledger exists.
  if(route.billing!=='byok')return null
  // Operator-controlled conservative maximum quote for the complete request.
  // No quote, stale pricing or unknown model must return null.
  let quote
  try{quote=await quoteMaxCents({provider:route.provider,model:route.model,billing:route.billing,maxOutputTokens,inputCharacters})}catch{return null}
  if(!cents(quote)||quote>monthlyBudgetCents)return null
  return tx(tenantId,async c=>{
   // Lock the same tenant settings row that settings updates lock. Under READ
   // COMMITTED the subsequent aggregate sees committed prior reservations.
   const row=(await c.query('SELECT settings FROM public.communityportal_support_settings WHERE tenant_id=$1 FOR UPDATE',[tenantId])).rows[0]
   if(!row)return null
   const s=checkedSettings(row.settings)
   if(s.mode!==route.billing||s.provider!==route.provider||s.model!==route.model||s.monthlyBudgetCents!==monthlyBudgetCents)return null
   const m=(await c.query("SELECT COALESCE(SUM(reserved_cents),0)::text AS used FROM public.communityportal_support_usage WHERE tenant_id=$1 AND budget_month=date_trunc('month',CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date",[tenantId])).rows[0]
   if(!m||typeof m.used!=='string'||!/^\d+$/.test(m.used)||BigInt(m.used)+BigInt(quote)>BigInt(monthlyBudgetCents))return null
   const id=crypto.randomUUID()
   await c.query("INSERT INTO public.communityportal_support_usage (tenant_id,reservation_id,budget_month,provider,model,billing,reserved_cents) VALUES ($1,$2,date_trunc('month',CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date,$3,$4,$5,$6)",[tenantId,id,route.provider,route.model,route.billing,quote])
   return id
  })
 }
 async function recordUsage({tenantId,purpose,reservation,route,report}){
  if(!validTenant(tenantId)||purpose!=='administration_support'||typeof reservation!=='string'||!uuid.test(reservation)||!validRoute(route)||route.billing!=='byok'||!Array.isArray(report)||report.length>1)throw Error('Invalid support usage')
  const r=report[0]
  const status=r?.provider===route.provider&&r.status==='ok'?'reported':'uncertain'
  // Keep full original reservation even on errors or missing usage; never refund
  // ambiguous calls. This is a reservation ledger, not an invoice.
  const data=JSON.stringify(status==='reported'?usageCounts(r.usage):{})
  return tx(tenantId,async c=>{
   const result=await c.query("UPDATE public.communityportal_support_usage SET status=$6,usage=$7::jsonb,finalized_at=now() WHERE tenant_id=$1 AND reservation_id=$2 AND provider=$3 AND model=$4 AND billing=$5 AND status='reserved' RETURNING reservation_id",[tenantId,reservation,route.provider,route.model,route.billing,status,data])
   if(result.rows.length!==1)throw Error('Support reservation unavailable')
  })
 }
 return {repositoryForTenant,credentialRepository,reserveBudget,recordUsage}
}
module.exports={createSupportPostgres}
