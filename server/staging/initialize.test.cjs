const test=require('node:test'),assert=require('node:assert/strict')
const {initialize,safeFailure}=require('./initialize.cjs')
const env={PORTAL_DB_ENV:'development',PORTAL_EXPECTED_DB_HOST:'dev.example.test',PORTAL_MIGRATION_DATABASE_URL:'postgresql://owner:fake-secret@dev.example.test/communityportal_dev?sslmode=require',PORTAL_RUNTIME_PASSWORD:'a'.repeat(32)}
test('configuration failure reports a fixed category before migration',async()=>{
  for(const [changes,reason] of [
    [{PORTAL_EXPECTED_DB_HOST:''},/hostname only/],
    [{PORTAL_MIGRATION_DATABASE_URL:''},/environment secret/],
    [{PORTAL_MIGRATION_DATABASE_URL:'psql '+env.PORTAL_MIGRATION_DATABASE_URL},/plain PostgreSQL URL/],
    [{PORTAL_MIGRATION_DATABASE_URL:env.PORTAL_MIGRATION_DATABASE_URL.replace('/communityportal_dev','/communityportal')},/Select communityportal_dev/],
    [{PORTAL_EXPECTED_DB_HOST:'wrong.example.test'},/exactly match/],
    [{PORTAL_MIGRATION_DATABASE_URL:env.PORTAL_MIGRATION_DATABASE_URL.replace('dev.example.test','dev-pooler.example.test')},/pooling off/],
    [{PORTAL_RUNTIME_PASSWORD:'short!'},/32–128/]
  ]){
    const result=await initialize({...env,...changes},{apply:()=>assert.fail('must not migrate'),probe:()=>assert.fail('must not probe'),log:()=>{}})
    assert.equal(result.ok,false);assert.equal(result.stage,'Configuration preflight');assert.match(result.reason,reason)
    assert.doesNotMatch(JSON.stringify(result),/fake-secret/)
  }
})
test('migration and verification are distinguished; error details are never returned',async()=>{
 const secretError=Object.assign(Error('fake-secret SQL detail'),{code:'28P01'})
 let lines=[]
 const migration=await initialize(env,{apply:async()=>{throw secretError},probe:()=>assert.fail(),log:l=>lines.push(l)})
 assert.equal(migration.stage,'Owner migration');assert.match(migration.reason,/login rejected/);assert.deepEqual(lines,['Configuration preflight passed.'])
 lines=[]
 const runtime=await initialize(env,{apply:async()=>{},probe:async()=>{throw secretError},log:l=>lines.push(l)})
 assert.equal(runtime.stage,'Restricted runtime verification');assert.match(runtime.reason,/login rejected/);assert.deepEqual(lines,['Configuration preflight passed.','Owner migration completed.'])
 assert.doesNotMatch(JSON.stringify([migration,runtime,lines]),/fake-secret/)
 assert.doesNotMatch(safeFailure(Error('fake-secret')),/fake-secret/)
})
test('successful initialization passes runtime only credentials to probe',async()=>{
 let seen
 const result=await initialize(env,{apply:async()=>{},probe:async e=>{seen=e},log:()=>{}})
 assert.deepEqual(result,{ok:true})
 assert.equal(seen.PORTAL_MIGRATION_DATABASE_URL,undefined)
 assert.equal(new URL(seen.PORTAL_RUNTIME_DATABASE_URL).username,'communityportal_dev_runtime')
})
