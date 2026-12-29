const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const catalog=require('../config/database-providers.json');
for(const file of ['src/App.tsx','app.js']){
 const code=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
 const block=code.match(/\/\/ DATABASE_PREFERENCE_UI_START[\s\S]*?\/\/ DATABASE_PREFERENCE_UI_END/)[0];
 const context=vm.runInNewContext(block+'\n;({catalog:DB_PROVIDER_CATALOG,normalizeDatabasePreferenceDraft})');
 test(file+' matches catalog and strips prohibited settings by rejecting entire draft',()=>{
  assert.equal(JSON.stringify(context.catalog),JSON.stringify(catalog));
  const valid={engine:'postgres',mode:'dedicated',provider:'neon'};assert.equal(JSON.stringify(context.normalizeDatabasePreferenceDraft(valid)),JSON.stringify(valid));
  for(const invalid of [{...valid,password:'secret'},{...valid,connectionString:'postgres://secret'},{...valid,poolId:'x'},{...valid,engine:'mysql'},{...valid,provider:'unknown'}])assert.equal(context.normalizeDatabasePreferenceDraft(invalid),null);
 });
 test(file+' preference only mounted on database view with explicit local-only messaging',()=>{
  assert.match(code,/if \(databaseOnly\) return[\s\S]{0,180}DatabasePreferencePanel/);
  assert.match(block,/No database connection or migration has been changed/);assert.match(block,/local preference draft/);
  assert.ok(!block.includes('fetch('));
 });
}
