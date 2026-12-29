// Node HTTP adapter; mount at /api/covenant-review. Requires real auth, CSRF,
// tenant job queue and publication service from the host. Never trusts browser UI identity.
const idPattern=/^[a-f0-9-]{36}$/i
function createReviewHttpHandler({authenticate,authorize,verifyMutation,queue,publication,allowedOrigin}){
  if([authenticate,authorize,verifyMutation,queue?.enqueue,queue?.get,publication?.getPublished,publication?.getDraft,publication?.publish].some(f=>typeof f!=='function')||typeof allowedOrigin!=='string'||!/^https:\/\/[^/]+$/.test(allowedOrigin))throw Error('Trusted HTTP configuration required')
  const reply=(res,status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))}
  async function body(req){
    let text=''
    for await(const part of req){text+=part;if(Buffer.byteLength(text)>4096)throw Error('Body too large')}
    return JSON.parse(text)
  }
  return async(req,res)=>{
    const origin=req.headers.origin
    res.setHeader('Vary','Origin')
    if(origin===allowedOrigin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true')}
    if(origin&&origin!==allowedOrigin)return reply(res,403,{error:'Origin not allowed'})
    if(req.method==='OPTIONS'){
      if(origin!==allowedOrigin)return reply(res,403,{error:'Origin not allowed'})
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Portal-Review')
      res.statusCode=204;return res.end()
    }
    try{
      const identity=await authenticate(req)
      if(!identity||!identity.actor||!identity.tenantId)return reply(res,401,{error:'Secure portal session required'})
      const {actor,tenantId}=identity
      const path=new URL(req.url,'http://localhost').pathname.replace(/^\/api\/covenant-review/,'')
      if(req.method==='GET'&&path==='/published')return reply(res,200,await publication.getPublished({actor,tenantId}))
      if(!await authorize({actor,tenantId,action:'unity.write'})||!await authorize({actor,tenantId,action:'ai.configure'}))return reply(res,403,{error:'Administrator access required'})
      if(req.method==='GET'&&path.startsWith('/jobs/')){
        const id=path.slice(6);if(!idPattern.test(id))return reply(res,400,{error:'Invalid job'})
        const j=await queue.get({actor,tenantId,id}) // Must enforce tenant ownership in queue storage.
        if(!j)return reply(res,404,{error:'Job unavailable'})
        return reply(res,200,{id,state:j.state,draftId:j.draftId||null})
      }
      if(req.method==='GET'&&path.startsWith('/draft/')){
        const id=path.slice(7);if(!idPattern.test(id))return reply(res,400,{error:'Invalid draft'})
        return reply(res,200,await publication.getDraft({actor,tenantId,id}))
      }
      if(req.method!=='POST'||origin!==allowedOrigin||req.headers['x-portal-review']!=='1'||!await verifyMutation(req,identity))return reply(res,403,{error:'Mutation not authorized'})
      const value=await body(req)
      if(path==='/run'){
        if(!await authorize({actor,tenantId,action:'ai.run'}))return reply(res,403,{error:'AI not entitled'})
        const p=value?.approvedProviders
        if(!Array.isArray(p)||!p.length||p.length>4||new Set(p).size!==p.length||p.some(x=>!['claude','gemini','openai','grok'].includes(x)))return reply(res,400,{error:'Approve the selected providers'})
        // Durable queue must enforce tenant limits, deduplication and actor reauthorization in worker.
        const id=await queue.enqueue({actor,tenantId,approvedProviders:p})
        return reply(res,202,{id,state:'queued'})
      }
      if(path==='/publish'){
        if(!idPattern.test(value?.id||'')||value?.acknowledged!==true)return reply(res,400,{error:'Explicit review approval required'})
        return reply(res,200,await publication.publish({actor,tenantId,id:value.id,acknowledged:true}))
      }
      return reply(res,404,{error:'Unknown endpoint'})
    }catch{return reply(res,409,{error:'Review unavailable or not authorized. Check server configuration, current sources and review status.'})}
  }
}
module.exports={createReviewHttpHandler}
