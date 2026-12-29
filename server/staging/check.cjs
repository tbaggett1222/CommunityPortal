const crypto=require('node:crypto')
const {makePool,verifyDatabase,verifyRestrictedRole}=require('./connection.cjs')
// Runtime-only synthetic round trip. No resident data; rollback even on success.
async function check(env=process.env){
  const pool=makePool(env,'PORTAL_RUNTIME_DATABASE_URL',{runtime:true});let client
  try{
    client=await pool.connect();await verifyDatabase(client);await verifyRestrictedRole(client)
    const tenant='probe-'+crypto.randomUUID(),other='probe-'+crypto.randomUUID(),report=crypto.randomUUID()
    await client.query('BEGIN')
    await client.query("SELECT set_config('portal.tenant_id',$1,true)",[tenant])
    await client.query('INSERT INTO public.communityportal_ai_settings(tenant_id,version,settings) VALUES($1,1,$2::jsonb)',[tenant,JSON.stringify({synthetic:true})])
    await client.query('INSERT INTO public.communityportal_ai_reports(tenant_id,report_id,report) VALUES($1,$2,$3::jsonb)',[tenant,report,JSON.stringify({synthetic:true})])
    const same=await client.query('SELECT settings FROM public.communityportal_ai_settings WHERE tenant_id=$1',[tenant]);if(same.rows[0]?.settings?.synthetic!==true)throw Error('Round trip failed')
    await client.query("SELECT set_config('portal.tenant_id',$1,true)",[other])
    for(const query of ['SELECT tenant_id FROM public.communityportal_ai_settings WHERE tenant_id=$1','SELECT tenant_id FROM public.communityportal_ai_reports WHERE tenant_id=$1']){
      const cross=await client.query(query,[tenant]);if(cross.rows.length!==0)throw Error('Cross-tenant read leak')
    }
    await client.query('SAVEPOINT deny_write')
    let denied=false;try{await client.query('INSERT INTO public.communityportal_ai_settings(tenant_id,version,settings) VALUES($1,1,$2::jsonb)',[tenant,'{}'])}catch(e){denied=e.code==='42501'}
    await client.query('ROLLBACK TO SAVEPOINT deny_write');if(!denied)throw Error('Cross-tenant write not denied')
    await client.query('ROLLBACK');return true
  }catch(e){if(client)try{await client.query('ROLLBACK')}catch{};throw e}
  finally{if(client)client.release();await pool.end()}
}
if(require.main===module)check().then(()=>console.log('Development database verified: restricted role, synthetic round trip and cross-tenant denial. Probe rolled back.')).catch(()=>{console.error('Development verification failed. Check credentials, migration status and role grants. No credentials or SQL errors printed.');process.exitCode=1})
module.exports={check}
