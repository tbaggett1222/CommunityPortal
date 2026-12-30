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
async function boundedJson(response){
  if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('Identity verification unavailable')
  const reader=response.body.getReader()
  let bytes=0;const parts=[]
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>16384)throw Error('Identity response too large');parts.push(Buffer.from(value))}
  }finally{await reader.cancel().catch(()=>{})}
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
function createIntrospectionVerifier({endpoint,issuer,audience,clientId,clientSecret,requiredScope='portal.access',expectedTokenClientId,fetchImpl=fetch,now=Date.now}){
  const url=httpsUrl(endpoint);httpsUrl(issuer)
  if(![audience,clientId,clientSecret,requiredScope,expectedTokenClientId].every(v=>isCleanString(v,2048))||/\s/.test(requiredScope)||typeof fetchImpl!=='function'||typeof now!=='function')throw Error('Invalid identity configuration')
  const basic=Buffer.from(encodeForm(clientId)+':'+encodeForm(clientSecret)).toString('base64')
  return async function verifyAccessToken(token){
    if(typeof token!=='string'||!tokenPattern.test(token))return null
    try{
      const r=await fetchImpl(url.href,{method:'POST',headers:{Authorization:'Basic '+basic,'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({token,token_type_hint:'access_token'}).toString(),redirect:'error',signal:AbortSignal.timeout(5000)})
      const v=await boundedJson(r)
      const seconds=Math.floor(now()/1000)
      const audiences=typeof v?.aud==='string'?[v.aud]:v?.aud
      if(v?.active!==true||v.iss!==issuer||!isCleanString(v.sub,255)||v.client_id!==expectedTokenClientId||
         !Array.isArray(audiences)||!audiences.every(a=>typeof a==='string')||!audiences.includes(audience)||
         !Number.isSafeInteger(v.exp)||v.exp<=seconds||!Number.isSafeInteger(v.exp*1000)||
         (v.nbf!==undefined&&(!Number.isSafeInteger(v.nbf)||v.nbf>seconds))||
         (v.token_type!==undefined&&(typeof v.token_type!=='string'||v.token_type.toLowerCase()!=='bearer'))||
         typeof v.scope!=='string'||!v.scope.split(/\s+/).includes(requiredScope))return null
      return {issuer,subject:v.sub,expiresAt:v.exp*1000}
    }catch{return null}
  }
}
module.exports={createIntrospectionVerifier,tokenPattern}
