const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
for(const file of ['src/App.tsx','app.js']){
 const code=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
 const component=code.slice(code.indexOf('function AdminVotingPage('),code.indexOf('function AdminModulesPage'));
 const split=component.indexOf('if (databaseOnly) return');
 const roster=component.indexOf('Admin visibility:',split);
 test(file+' separates data tools and roster without duplicating controls',()=>{
  assert.ok(split>=0&&roster>split);
  for(const label of ['Storage & connection','Backup health policy','Export full backup JSON','Export full CSV (all data)','Selective restore options','PostgreSQL sync, restore, and record viewer','Run checklist','Load records']){
   assert.ok(component.slice(split,roster).includes(label),label);assert.ok(!component.slice(roster).includes(label),label);
  }
  assert.match(component.slice(roster),/Lot-level voting roster/);
  assert.match(component.slice(split,roster),/Not configured\. Continue using JSON/);
  assert.match(component.slice(split,roster),/!dbApiBaseUrl/);
 });
 test(file+' restricts both navigation and rendering to existing approved full-admin predicate',()=>{
  assert.match(code,/canEditBranding\(user,\s*adminAccessGrades,\s*adminAccessEntries\)\s*\?\s*\[[^\n]*id:\s*"admin-database"/);
  assert.match(code,/Administration Center/);
  assert.match(code,/id:\s*"admin-branding",\s*label:\s*"Branding"/);
  assert.match(code,/page === "admin-database" && canEditBranding\(user, adminAccessGrades, adminAccessEntries\)/);
  assert.match(code,/databaseOnly[=:]\s*\{?page === "admin-database"/);
  if(file==='app.js')new vm.Script(code);
 });
}
