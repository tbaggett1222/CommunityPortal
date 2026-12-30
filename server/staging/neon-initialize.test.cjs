const test=require('node:test'),assert=require('node:assert/strict')
const {discoverDevelopment,run}=require('./neon-initialize.cjs')
const env={NEON_PROJECT_ID:'test-project-123',NEON_API_KEY:'fake-api-secret',PORTAL_DB_ENV:'development',PORTAL_CONFIRM_DEVELOPMENT_MIGRATION:'communityportal_dev',PORTAL_RUNTIME_PASSWORD:'a'.repeat(32)}
const host='ep-dev.example.neon.tech'
function fixtures(){
 return {
   project:{project:{id:env.NEON_PROJECT_ID,name:'CommunityPortal'}},
   branches:{branches:[{name:'production',id:'br-prod',default:true},{name:'development',id:'br-dev',parent_id:'br-prod',default:false}]},
   databases:{databases:[{name:'communityportal_dev'}]},
   endpoints:{endpoints:[{id:'ep-dev',branch_id:'br-dev',type:'read_write',host}]},
   connection_uri:{uri:'postgresql://neondb_owner:fake-owner-secret@'+host+'/communityportal_dev?sslmode=require&channel_binding=require'}
 }
}
function mock(data,calls=[]){
 return async(url,opts)=>{
   assert.equal(url.origin,'https://console.neon.tech')
   assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error')
   assert.equal(opts.headers.Authorization,'Bearer fake-api-secret')
   calls.push(url)
   const resource=url.pathname.split('/').at(-1)
   const body=data[resource===env.NEON_PROJECT_ID?'project':resource]
   assert.ok(body,'Unexpected API request')
   return {ok:true,json:async()=>body}
 }
}
test('uses explicit development branch, database and direct endpoint, not the old manual credentials',async()=>{
 const calls=[]
 const resolved=await discoverDevelopment({...env,PORTAL_EXPECTED_DB_HOST:'ep-prod.example.neon.tech',PORTAL_MIGRATION_DATABASE_URL:'old'},mock(fixtures(),calls))
 const request=calls.at(-1)
 assert.equal(request.searchParams.get('branch_id'),'br-dev')
 assert.equal(request.searchParams.get('endpoint_id'),'ep-dev')
 assert.equal(request.searchParams.get('database_name'),'communityportal_dev')
 assert.equal(request.searchParams.get('pooled'),'false')
 assert.equal(resolved.PORTAL_EXPECTED_DB_HOST,host)
 assert.equal(resolved.NEON_API_KEY,undefined);assert.equal(resolved.NEON_PROJECT_ID,undefined)
 assert.equal(new URL(resolved.PORTAL_MIGRATION_DATABASE_URL).hostname,host)
})
test('rejects wrong project, non-child/default branch, absent database, wrong endpoint, and wrong URI',async()=>{
 for(const change of [
  x=>x.project.project.name='Other',
  x=>x.branches.branches[1].parent_id='br-other',
  x=>x.branches.branches[1].default=true,
  x=>x.branches.branches.pop(),
  x=>x.databases.databases[0].name='communityportal',
  x=>x.endpoints.endpoints[0].branch_id='br-prod',
  x=>x.connection_uri.uri=x.connection_uri.uri.replace(host,'ep-other.example.neon.tech'),
  x=>x.connection_uri.uri=x.connection_uri.uri.replace('communityportal_dev','communityportal')
 ]){
  const data=fixtures();change(data)
  const result=await run(env,{fetcher:mock(data),init:()=>assert.fail('must not migrate'),log:()=>{}})
  assert.equal(result.ok,false);assert.equal(result.stage,'Neon integration lookup')
  assert.doesNotMatch(JSON.stringify(result),/fake-owner-secret|fake-api-secret/)
 }
})
test('only sends verified connection to initializer, never logs credentials',async()=>{
 let resultEnv;const logs=[]
 const result=await run(env,{fetcher:mock(fixtures()),init:async e=>{resultEnv=e;return {ok:true}},log:l=>logs.push(l)})
 assert.equal(result.ok,true);assert.equal(resultEnv.NEON_API_KEY,undefined)
 assert.match(logs.join(' '),/Verified development hostname/)
 assert.doesNotMatch(logs.join(' '),/fake-owner-secret|fake-api-secret|a{32}/)
})
test('missing integration or API failure stops before migration with fixed message',async()=>{
 for(const [e,f] of [[{...env,NEON_PROJECT_ID:''},mock(fixtures())],[env,async()=>({ok:false,status:403})],[env,async()=>{throw Error('fake-api-secret')}]]){
  const result=await run(e,{fetcher:f,init:()=>assert.fail('must not migrate'),log:()=>{}})
  assert.equal(result.ok,false);assert.doesNotMatch(JSON.stringify(result),/fake-api-secret/)
 }
})
