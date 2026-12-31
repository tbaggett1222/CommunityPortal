// Server-only, redacted development database metadata. Never serialize options or URLs.
const HOST='ep-broad-glade-blln9o1k.c-17.us-east-1.aws.neon.tech'
const DATABASE='communityportal_dev',ORIGIN='https://communityportal-support-dev.onrender.com'
const {validSummary}=require('./support-dashboard.cjs')
function createDatabaseInfo(env,{load=()=>require('./connection.cjs').connectionOptions}={}){
 if(env.PORTAL_SUPPORT_DEV_ONLY!=='yes'||env.PORTAL_DB_ENV!=='development'||env.PORTAL_SUPPORT_GENERATION_ENABLED!=='no'||env.PORTAL_SUPPORT_MEMBERSHIP_PROBE!=='yes'||env.PORTAL_SUPPORT_SESSION_TEST!=='yes'||env.PORTAL_SUPPORT_OPERATIONS_PROBE!=='yes')return null
 if(env.PORTAL_EXPECTED_DB_HOST!==HOST||env.PORTAL_SUPPORT_ALLOWED_ORIGIN!==ORIGIN)throw Error('Development database target rejected')
 const connectionOptions=load()
 const roles=[['PORTAL_SUPPORT_IDENTITY_DATABASE_URL','communityportal_dev_identity_reader'],['PORTAL_SUPPORT_OPERATIONS_DATABASE_URL','communityportal_dev_operations_reader']]
 if(env.PORTAL_SUPPORT_REGISTRY_ADMIN==='yes')roles.push(['PORTAL_SUPPORT_REGISTRY_DATABASE_URL','communityportal_dev_registry_writer'])
 for(const [key,user] of roles){
  const o=connectionOptions(env,key)
  if(o.host!==HOST||o.database!==DATABASE||o.user!==user||o.ssl?.rejectUnauthorized!==true)throw Error('Database configuration rejected')
 }
 // Explicit allowlist, no password, userinfo, raw URL, secret or query parameters.
 return Object.freeze({provider:'Neon PostgreSQL',environment:'Development',host:HOST,database:DATABASE,port:5432,apiOrigin:ORIGIN,registryConfigured:roles.length===3})
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const field=(name,value)=>'<dt style="font-size:13px;color:#53645c;margin-top:13px">'+esc(name)+'</dt><dd style="margin:3px 0;font-weight:600;overflow-wrap:anywhere">'+esc(value)+'</dd>'
function renderAdministrationCenter({registryEnabled=false,databaseEnabled=false}={}){
 return '<p>Development environment · Administrator access</p><div style="display:grid;gap:16px"><section style="border:1px solid #d1d7ce;border-radius:8px;padding:16px"><h2>Database &amp; Integrations</h2><p>View the database endpoint, API URL, connection security and live database checks.</p>'+(databaseEnabled?'<a href="/admin/database">Database &amp; Integrations</a>':'<p>Database information unavailable.</p>')+'</section><section style="border:1px solid #d1d7ce;border-radius:8px;padding:16px"><h2>Resident and lot management</h2><p>Review registration approvals and synthetic lot designations.</p>'+(registryEnabled?'<a href="/admin/registry">Manage test residents and lots</a>':'<p>Not enabled.</p>')+'</section></div><p><a href="/dashboard">Dashboard</a> <a href="/session">Session</a></p>'
}
function renderDatabaseInfo(info,{summary,registryStatus,checkedAt}){
 const connected=validSummary(summary)
 const status=connected?'Connected · Operational read verified':'Connection check failed · No counts available'
 const registryLabel=registryStatus==='verified'?'Verified · Restricted administration read':registryStatus==='failed'?'Check failed': 'Not enabled'
 const counts=connected?'<dl>'+field('Active lots',summary.totalLots)+field('Contacted lots',summary.contactedLots)+(summary.registry?field('Approved registrations',summary.registry.approvedRegistrations)+field('Pending approvals',summary.registry.pendingRegistrations):'')+'</dl>':'<p>Operational metrics are unavailable. No cached or fabricated counts are displayed.</p>'
 return '<p>Development environment only. Connection credentials are never shown.</p><section style="border:1px solid #d1d7ce;border-radius:9px;padding:16px"><h2>Database configuration</h2><dl>'+field('Provider',info.provider)+field('Environment',info.environment)+field('Database name',info.database)+field('Database endpoint',info.host)+field('Port',info.port)+field('Backend API URL',info.apiOrigin)+field('Transport security','TLS with server certificate verification required')+field('Credentials','Server-side secrets only')+'</dl></section><section style="border:1px solid #d1d7ce;border-radius:9px;padding:16px;margin-top:16px"><h2>Connection health</h2><p role="status"><strong>'+esc(status)+'</strong></p><dl>'+field('Identity and HOA membership','Verified for this request')+field('Registry administration connection',registryLabel)+field('Last checked (UTC)',checkedAt)+'</dl><a href="/admin/database">Test secure connection</a></section><section style="border:1px solid #d1d7ce;border-radius:9px;padding:16px;margin-top:16px"><h2>Live database statistics</h2>'+counts+'<p>Voting and comment metrics are not connected.</p></section><section style="border:1px solid #d1d7ce;border-radius:9px;padding:16px;margin-top:16px"><h2>Database management</h2><p>Provider switching, credential changes, backups and restores are not enabled here. No changes can be made from this page.</p></section><p><a href="/admin">Administration Center</a> <a href="/dashboard">Dashboard</a></p>'
}
module.exports={createDatabaseInfo,renderAdministrationCenter,renderDatabaseInfo}
