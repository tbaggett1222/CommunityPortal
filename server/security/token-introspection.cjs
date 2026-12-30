// RFC 7662 adapter for providers that support authenticated introspection.
// Configuration is trusted server-only. Never accept endpoint/credentials from a request.
const tokenPattern=/^[A-Za-z0-9._~+\/=-]{1,8192}$/
const encodeForm=value=>new URLSearchParams({v:value}).toString().slice(2)
function isCleanString(v,max){return typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v)}
function httpsUrl(v){
  if(!isCleanString(v,2048))throw Error('Invalid identity configuration')
  const u=new URL(v)
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Identity configuration requires an HTTPS URL')
  return u
}
async function boundedJson(response,allowError=false){
  if((!response.ok&&!allowError)||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Identity verification unavailable')
  const reader=response.body.getReader()
  let bytes=0;const parts=[]
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384)throw Error('Identity response too large');parts.push(Buffer.from(value))}
  }finally{await reader.cancel().catch(()=>{})}
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
function createIntrospectionVerifier({endpoint,issuer,audience,clientId,clientSecret,requiredScope='portal.access',expectedTokenClientId,fetchImpl=fetch,now=Date.now,onReject=()=>{}}){
  const url=httpsUrl(endpoint);httpsUrl(issuer)
  if(![audience,clientId,clientSecret,requiredScope,expectedTokenClientId].every(v=>isCleanString(v,2048))||/\s/.test(requiredScope)||typeof fetchImpl!=='function'||typeof now!=='function')throw Error('Invalid identity configuration')
  const basic=Buffer.from(encodeForm(clientId)+':'+encodeForm(clientSecret)).toString('base64')
  const reject=reason=>{try{onReject(reason)}catch{};return null}
  return async function verifyAccessToken(token){
    if(typeof token!=='string'||!tokenPattern.test(token))return reject('invalid_token_format')
    try{
      const r=await fetchImpl(url.href,{method:'POST',headers:{Authorization:'Basic '+basic,'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({token,token_type_hint:'access_token'}).toString(),redirect:'error',signal:AbortSignal.timeout(5000)})
      if(!r.ok){
        // Only log a numeric HTTP status and a fixed OAuth error category.
        const status=Number.isInteger(r.status)&&r.status>=400&&r.status<=599?r.status:'other'
        let category='unknown'
        try{
          const error=(await boundedJson(r,true))?.error
          if(['invalid_client','invalid_request','invalid_grant','unauthorized_client','invalid_token','invalid_scope','server_error','temporarily_unavailable','access_denied'].includes(error))category=error
        }catch{}
        return reject('introspection_http_'+status+'_'+category)
      }
      const v=await boundedJson(r)
      const seconds=Math.floor(now()/1000)
      const audiences=typeof v?.aud==='string'?[v.aud]:v?.aud
      if(v?.active!==true)return reject('inactive')
      if(v.iss!==issuer)return reject('issuer_mismatch')
      if(!isCleanString(v.sub,255))return reject('subject_missing')
      if(v.client_id!==expectedTokenClientId)return reject('client_mismatch')
      if(!Array.isArray(audiences)||!audiences.every(a=>typeof a==='string')||!audiences.includes(audience))return reject('audience_mismatch')
      if(!Number.isSafeInteger(v.exp)||v.exp<=seconds||!Number.isSafeInteger(v.exp*1000))return reject('expiry_invalid')
      if(v.nbf!==undefined&&(!Number.isSafeInteger(v.nbf)||v.nbf>seconds))return reject('not_yet_valid')
      if(v.token_type!==undefined&&(typeof v.token_type!=='string'||v.token_type.toLowerCase()!=='bearer'))return reject('token_type_invalid')
      if(typeof v.scope!=='string'||!v.scope.split(/\s+/).includes(requiredScope))return reject('scope_missing')
      return {issuer,subject:v.sub,expiresAt:v.exp*1000}
    }catch{return reject('introspection_network_or_response_failure')}
  }
}
module.exports={createIntrospectionVerifier,tokenPattern}
