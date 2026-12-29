const test=require('node:test')
const assert=require('node:assert/strict')
const {createPostgresRepository,createDatabaseRouter}=require('./postgres.cjs')
function mockPool(rows=[], failure=false){
  const calls=[];let released=0
  return {calls,get released(){return released},connect:async()=>({
    query:async(sql,params)=>{calls.push({sql,params});if(failure&&sql.startsWith('SELECT version'))throw Error('db');return {rows}},
    release:()=>{released++},
  })}
}
test('all reads use trusted tenant scope in one transaction with parameterization',async()=>{
  const pool=mockPool([{version:1,settings:{}}])
  const repo=createPostgresRepository(pool,'hoa-a')
  await repo.getSettings()
  assert.deepEqual(pool.calls.map(c=>c.sql),['BEGIN',"SELECT set_config('portal.tenant_id', $1, true)",'SELECT version, settings FROM communityportal_ai_settings WHERE tenant_id = $1','COMMIT'])
  assert.deepEqual(pool.calls[1].params,['hoa-a']);assert.deepEqual(pool.calls[2].params,['hoa-a']);assert.equal(pool.released,1)
})
test('optimistic version conflict rolls back',async()=>{
  const pool=mockPool()
  await assert.rejects(createPostgresRepository(pool,'hoa-a').saveSettings({},2),/conflict/)
  assert.equal(pool.calls.at(-1).sql,'ROLLBACK');assert.equal(pool.released,1)
})
test('database error rolls back and releases connection',async()=>{
  const pool=mockPool([],true)
  await assert.rejects(createPostgresRepository(pool,'hoa-a').getSettings(),/db/)
  assert.equal(pool.calls.at(-1).sql,'ROLLBACK');assert.equal(pool.released,1)
})
test('platform placement routes shared, dedicated, and customer-owned pools without fallback',async()=>{
  const a=mockPool(),b=mockPool(),c=mockPool()
  const map={a:{mode:'shared',adapter:'postgres',poolId:'shared'},b:{mode:'dedicated',adapter:'postgres',poolId:'dedicated'},c:{mode:'byodb',adapter:'postgres',poolId:'customer'}}
  const route=createDatabaseRouter({lookupTenantPlacement:async(id)=>map[id],pools:{shared:a,dedicated:b,customer:c}})
  for(const id of ['a','b','c']) await (await route(id)).getSettings()
  assert.deepEqual([a,b,c].map(p=>p.calls[2].params[0]),['a','b','c'])
  await assert.rejects(route('unknown'),/unavailable/)
})
