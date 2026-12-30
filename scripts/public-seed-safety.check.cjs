const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
for(const file of ['src/App.tsx','app.js']){
 const code=fs.readFileSync(path.join(__dirname,'..',file),'utf8')
 test(file+' has no embedded sample resident comments, lot aliases or covenant records',()=>{
  for(const name of ['SEED_COMMENTS','LEGACY_SAMPLE_COMMENT_KEYS','RETIRED_LOT_NUMBER_REPLACEMENTS','DEFAULT_COVENANT_DOCS']){
   const m=code.match(new RegExp('(?:const|let|var) '+name+'\\s*=\\s*([\\s\\S]*?);'))
   assert.ok(m,name)
   const value=vm.runInNewContext(m[1]);assert.equal(Object.keys(value).length,0,name)
   if(name==='LEGACY_SAMPLE_COMMENT_KEYS')assert.equal(value.size,0)
  }
  assert.ok(!code.includes('Falling Waters'),'Community-specific example label')
  // Generic bootstrap aliases are not a secure identity or authorization system.
  // Keep historical local initialization behavior until server auth replaces it.
 })
}
