// Metadata-only connection diagnostic. Never sends CC&R text or calls generation.
const hosts = Object.freeze({
  openai: 'https://api.openai.com/v1/models/',
  claude: 'https://api.anthropic.com/v1/models/',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models/',
  grok: 'https://api.grok.com/v1/models/',
})
const validModelId = id => typeof id==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(id) && !/^(sk-|AIza|xai-|Bearer)/i.test(id)
async function checkModelMetadata({provider,model,apiKey},fetchImpl=fetch) {
  if (!Object.hasOwn(hosts,provider)||!validModelId(model)) return {status:'unsupported'}
  if (typeof apiKey!=='string'||!apiKey.trim()) return {status:'credential_unavailable'}
  const headers = provider==='gemini'?{'x-goog-api-key':apiKey}:
    provider==='claude'?{'x-api-key':apiKey,'anthropic-version':'2023-06-01'}:{Authorization:'Bearer '+apiKey}
  try {
    const response=await fetchImpl(hosts[provider]+encodeURIComponent(model),{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(10000)})
    if (!response.ok) {
      if (response.status===401||response.status===403) return {status:'access_denied'}
      if (response.status===404) return {status:'model_not_found'}
      if (response.status===429) return {status:'rate_limited'}
      return {status:'provider_unavailable'}
    }
    const body=await response.json()
    if(provider==='gemini') {
      if(body?.name!=='models/'+model) return {status:'unverified_response'}
      if(!body.supportedGenerationMethods?.includes('generateContent')) return {status:'generation_not_listed'}
    } else if (body?.id!==model) return {status:'unverified_response'}
    return {status:'metadata_visible'}
  } catch {
    // Do not reveal upstream messages, request headers, credentials or body.
    return {status:'provider_unavailable'}
  }
}
module.exports={checkModelMetadata,validModelId}
