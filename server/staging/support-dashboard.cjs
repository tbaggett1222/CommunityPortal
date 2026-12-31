// Read-only development dashboard. Receives only server-verified aggregate counts.
// No local storage, browser API calls, external scripts, identity or vote data.
const registryKeys=['approvedRegistrations','pendingRegistrations','revokedRegistrations','primaryAssignedLots','secondaryAssignments']
function validSummary(s) {
  return !!s && ['totalLots','contactedLots','notContactedLots'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)
    && s.contactedLots<=s.totalLots && s.notContactedLots===s.totalLots-s.contactedLots
    && (s.registry===undefined || (!!s.registry && registryKeys.every(k=>Number.isSafeInteger(s.registry[k])&&s.registry[k]>=0) && s.registry.primaryAssignedLots<=s.totalLots))
}
function renderDashboard(summary,{adminEnabled=false}={}) {
  if(!validSummary(summary))throw Error('Invalid operational summary')
  const {totalLots,contactedLots,notContactedLots}=summary
  const coverage=totalLots?Math.round(contactedLots/totalLots*1000)/10:null
  const percentage=coverage===null?'Not applicable':coverage+'%'
  const count=n=>n.toLocaleString('en-US')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CommunityPortal | Development dashboard</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f2eb;color:#173528;font:16px system-ui,sans-serif}header{background:#173528;color:#fff;padding:20px max(24px,calc((100% - 1080px)/2))}header div{font:700 23px Georgia,serif}header span{display:block;color:#d7e4da;font-size:13px;margin-top:5px}main{max-width:1128px;margin:auto;padding:30px 24px 48px}h1,h2{font-family:Georgia,serif;line-height:1.2}h1{font-size:32px;margin:0 0 10px}h2{font-size:21px;margin:0 0 16px}p{line-height:1.5}a,button{font:inherit;cursor:pointer;border:1px solid #173528;border-radius:7px;color:#173528;background:#fff;padding:12px 16px;text-decoration:none;min-height:44px;display:inline-block}a.primary{background:#173528;color:#fff}a:focus-visible,button:focus-visible{outline:3px solid #d4a756;outline-offset:3px}form{margin:0}.toolbar{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0}.muted{color:#53645c}.notice{border:1px solid #b6d1be;background:#edf6ee;border-radius:9px;padding:12px 16px;margin:18px 0}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:20px 0}.tile,.panel{background:#fff;border:1px solid #d1d7ce;border-radius:10px;padding:18px}.tile{border-top:4px solid #397a64}.tile:nth-child(1){border-top-color:#173528}.tile:nth-child(3){border-top-color:#b38a3e}.tile:nth-child(4){border-top-color:#397a64}.value{display:block;font:700 clamp(24px,3vw,34px) Georgia,serif;overflow-wrap:anywhere;margin-bottom:6px}.metric{font-size:14px;color:#53645c}.panel{margin-top:18px;padding:24px}.meter{width:100%;height:18px;background:#deded6;border-radius:12px;overflow:hidden;margin:16px 0}.fill{height:100%;background:#397a64}table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.5}th{text-align:left;background:#173528;color:white;padding:12px}td{padding:13px 12px;border-bottom:1px solid #deded6}tbody tr:nth-child(even){background:#f5f2eb}.pending{display:flex;flex-wrap:wrap;gap:10px 22px;color:#53645c}.pending span{border-bottom:1px solid #ddd;padding-bottom:4px}footer{font-size:13px;color:#53645c;margin-top:24px}
@media(max-width:760px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}main{padding:24px 16px}.panel{padding:16px}h1{font-size:27px}}@media(max-width:360px){.grid{grid-template-columns:1fr}th,td{padding:8px 6px}}
</style></head><body>
<header><div>CommunityPortal</div><span>Development · Test HOA</span></header>
<main><h1>Community dashboard</h1><p class="muted">Operational overview · Synthetic records only</p>
<div class="notice" role="status"><strong>Database connected.</strong> These operational counts were retrieved from the development database for this verified session.</div>
<nav class="toolbar" aria-label="Dashboard actions"><a class="primary" href="/dashboard">Refresh dashboard</a><a href="/session">Return to session</a>${adminEnabled?'<a href="/admin">Administration Center</a>':''}<form method="post" action="/session/logout"><button type="submit">Sign out</button></form></nav>
<section class="grid" aria-label="Key lot metrics">
<div class="tile"><strong class="value">${count(totalLots)}</strong><span class="metric">Total active lots</span></div>
<div class="tile"><strong class="value">${count(contactedLots)}</strong><span class="metric">Lots contacted</span></div>
<div class="tile"><strong class="value">${count(notContactedLots)}</strong><span class="metric">Lots not yet contacted</span></div>
<div class="tile"><strong class="value">${percentage}</strong><span class="metric">Outreach coverage</span></div></section>
<section class="panel"><h2>Owner outreach progress</h2><p>${totalLots?count(contactedLots)+' of '+count(totalLots)+' active lots contacted':'No active lots are available for this test HOA.'}</p>
${coverage===null?'':`<div class="meter" role="progressbar" aria-label="Active lots contacted" aria-valuenow="${coverage}" aria-valuemin="0" aria-valuemax="100"><div class="fill" style="width:${coverage}%"></div></div>`}
<table><thead><tr><th scope="col">Outreach status</th><th scope="col">Lots</th><th scope="col">Next action</th></tr></thead><tbody>
<tr><td>Contacted</td><td>${count(contactedLots)}</td><td>Maintain follow-up</td></tr>
<tr><td>Not yet contacted</td><td>${count(notContactedLots)}</td><td>Prioritize outreach</td></tr>
</tbody></table></section>
${summary.registry?`<section class="panel"><h2>Resident registration and lot assignments</h2><p class="muted">Registry designations only; actual ballot eligibility is not enabled.</p>
<div class="grid" aria-label="Registration metrics"><div class="tile"><strong class="value">${count(summary.registry.approvedRegistrations)}</strong><span class="metric">Approved registrations</span></div><div class="tile"><strong class="value">${count(summary.registry.pendingRegistrations)}</strong><span class="metric">Pending approval</span></div><div class="tile"><strong class="value">${count(summary.registry.revokedRegistrations)}</strong><span class="metric">Revoked registrations</span></div><div class="tile"><strong class="value">${count(summary.registry.primaryAssignedLots)}</strong><span class="metric">Lots with designated primary</span></div></div>
<table><thead><tr><th scope="col">Assignment status</th><th scope="col">Count</th></tr></thead><tbody><tr><td>Active lots with approved primary designation</td><td>${count(summary.registry.primaryAssignedLots)}</td></tr><tr><td>Active lots without approved primary designation</td><td>${count(totalLots-summary.registry.primaryAssignedLots)}</td></tr><tr><td>Approved secondary assignments</td><td>${count(summary.registry.secondaryAssignments)}</td></tr></tbody></table></section>`:''}
<section class="panel"><h2>Additional dashboard metrics</h2><p class="muted">Not connected in this development stage. No local or historical counts are displayed.</p><div class="pending">${summary.registry?'':'<span>Registered residents</span>'}<span>Engaged residents</span><span>Votes recorded</span><span>Comments</span></div></section>
<footer>Read-only development dashboard · Verified session required · No real HOA data</footer></main></body></html>`
}
module.exports={validSummary,renderDashboard}
