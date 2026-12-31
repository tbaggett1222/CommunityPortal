// Development-only command adapter. No direct writer table access.
const HOST='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech',ROLE='communityportal_dev_registry_writer'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const lot=/^synthetic-[a-z0-9-]{1,49}$/
const actions=['approve','revoke','assign','deactivate'],accesses=['primary_voter','secondary_resident'],statuses=['approved','pending','revoked']
function validCommand(c){
 if(!c||!actions.includes(c.action)||!uuid.test(c.actor||''))return false
 if(c.action==='approve'||c.action==='revoke')return c.lot===null&&c.access===null
 return lot.test(c.lot||'')&&(c.action==='assign'?accesses.includes(c.access):c.access===null)
}
function createRegistryCheck(env,{load=()=>({Pool:require('pg').Pool,connectionOptions:require('./connection.cjs').connectionOptions}),now=Date.now}={}){
 if(env.PORTAL_SUPPORT_REGISTRY_ADMIN!=='yes')return null
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_EXPECTED_DB_HOST!==HOST)throw Error('Development registry only')
 const {Pool,connectionOptions}=load(),opts=connectionOptions(env,'PORTAL_SUPPORT_REGISTRY_DATABASE_URL')
 if(opts.user!==ROLE||opts.host!==HOST||opts.database!=='communityportal_dev'||opts.ssl?.rejectUnauthorized!==true)throw Error('Restricted registry role required')
 return async (identity,command=null)=>{
  if(!identity||identity.issuer!==env.PORTAL_SUPPORT_TOKEN_ISSUER||identity.subject!==env.PORTAL_SUPPORT_EXPECTED_TEST_SUBJECT||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=now()+15000||command&&!validCommand(command))return null
  const pool=new Pool({...opts,max:1,connectionTimeoutMillis:5000,statement_timeout:10000,query_timeout:11000,application_name:'communityportal-registry-dev'})
  pool.on('error',()=>{})
  try{
   const result=await pool.query(`SELECT current_user AS role,current_database() AS db,r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb,r.rolinherit,r.rolreplication,
    EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS has_membership,
    has_schema_privilege(current_user,'public','CREATE') AS schema_create,
    EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f') AND has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) AS table_access,
    has_function_privilege(current_user,'public.communityportal_dev_registry_action(text,text,text,uuid,text,text)','EXECUTE') AS can_execute
    FROM pg_roles r WHERE r.rolname=current_user`)
   const row=result.rows[0]
   if(result.rows.length!==1||row.role!==ROLE||row.db!=='communityportal_dev'||row.can_execute!==true||['rolsuper','rolbypassrls','rolcreaterole','rolcreatedb','rolinherit','rolreplication','has_membership','schema_create','table_access'].some(k=>row[k]!==false))throw Error('Registry role verification failed')
   if(identity.expiresAt<=now()+10000)return null
   const q=await pool.query('SELECT public.communityportal_dev_registry_action($1,$2,$3,$4::uuid,$5,$6) AS result',[identity.issuer,identity.subject,command?.action||'read',command?.actor||null,command?.lot||null,command?.access||null])
   return q.rows.length===1?q.rows[0].result:null
  }finally{await pool.end()}
 }
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function renderRegistry(data,csrf,adminEnabled=false){
 if(!data||!Array.isArray(data.residents)||!Array.isArray(data.lots)||!Array.isArray(data.assignments)||!Array.isArray(data.audit)||!/^[A-Za-z0-9_-]{43}$/.test(csrf))throw Error('Invalid registry')
 if(data.residents.some(r=>!uuid.test(r.actor)||!statuses.includes(r.status))||data.lots.some(l=>!lot.test(l))||data.assignments.some(a=>!uuid.test(a.actor)||!lot.test(a.lot)||!accesses.includes(a.access)))throw Error('Invalid registry data')
 const residentLabel=a=>'Test resident '+a.slice(-4),accessLabel=a=>a==='primary_voter'?'Primary designation':'Secondary resident'
 const input=(k,v)=>'<input type="hidden" name="'+k+'" value="'+esc(v)+'">'
 const form=(action,actor,body,fields='')=>'<form method="post" action="/admin/registry" style="display:inline-block;margin:4px 0">'+input('csrf',csrf)+input('action',action)+input('actor',actor)+fields+body+'</form>'
 const button=s=>'<button type="submit">'+s+'</button>'
 const regs=data.residents.map(r=>'<tr><td>'+residentLabel(r.actor)+'</td><td>'+esc(r.status)+'</td><td>'+(r.status==='pending'?form('approve',r.actor,button('Approve')):r.status==='approved'?form('revoke',r.actor,button('Revoke registration')):'—')+'</td></tr>').join('')
 const assignments=data.assignments.map(a=>'<tr><td>'+esc(a.lot)+'</td><td>'+residentLabel(a.actor)+'</td><td>'+accessLabel(a.access)+'</td><td>'+form('deactivate',a.actor,button('Deactivate'),input('lot',a.lot))+'</td></tr>').join('')
 const approved=data.residents.filter(r=>r.status==='approved')
 const select=(name,values,label)=>'<label style="display:block;margin:10px 0">'+label+'<select name="'+name+'" required style="display:block;width:100%;padding:9px">'+values.map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join('')+'</select></label>'
 const assign=approved.length&&data.lots.length?'<form method="post" action="/admin/registry">'+input('csrf',csrf)+input('action','assign')+select('actor',approved.map(r=>[r.actor,residentLabel(r.actor)]),'Approved registration')+select('lot',data.lots.map(l=>[l,l]),'Active lot')+select('access',accesses.map(a=>[a,accessLabel(a)]),'Designation')+button('Save assignment')+'</form>':'<p>No approved residents or active lots available.</p>'
 const audit=data.audit.map(a=>'<tr><td>'+esc(a.action)+'</td><td>'+esc(residentLabel(String(a.actor)))+'</td><td>'+esc(a.lot||'—')+'</td><td>'+esc(a.at)+'</td></tr>').join('')
 const table=(heads,rows)=>'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left;font-size:14px"><thead><tr>'+heads.map(h=>'<th style="padding:8px;background:#173528;color:#fff">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'
 return '<p><strong>Synthetic test records only.</strong> Approval does not activate login or grant ballot eligibility. Revocation deactivates all assignments for that registration.</p><a href="/dashboard">Dashboard</a> <a href="/session">Session</a>'+(adminEnabled?' <a href="/admin">Administration Center</a>':'')+'<h2>Registrations</h2>'+table(['Resident','Status','Action'],regs)+'<h2>Active lot assignments</h2>'+table(['Lot','Resident','Designation','Action'],assignments||'<tr><td colspan="4">No active assignments</td></tr>')+'<h2>Assign an approved resident</h2>'+assign+'<h2>Recent audit activity</h2>'+table(['Action','Resident','Lot','Time'],audit||'<tr><td colspan="4">No changes yet</td></tr>')
}
module.exports={createRegistryCheck,validCommand,renderRegistry}
