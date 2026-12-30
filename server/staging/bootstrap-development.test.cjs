const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const root=path.join(__dirname,'../..')
const script=fs.readFileSync(path.join(__dirname,'bootstrap-development.sql'),'utf8')
const sources=['server/staging/001_ai_schema.sql','server/data/proposed-migrations/002_tenant_identity.sql','server/data/proposed-migrations/003_support_persistence.sql','server/data/proposed-migrations/004_support_rate.sql']
test('development bootstrap embeds exact reviewed SQL sources in order',()=>{
 let end=-1
 for(const source of sources){
  const content=fs.readFileSync(path.join(root,source),'utf8').trimEnd()
  const block='-- BEGIN SOURCE: '+source+'\n'+content+'\n-- END SOURCE: '+source
  const index=script.indexOf(block);assert.ok(index>end,source);end=index+block.length
 }
 const tables=[...script.matchAll(/CREATE TABLE public\.(\w+)/g)].map(m=>m[1])
 assert.equal(tables.length,9);assert.equal(new Set(tables).size,9)
 for(const table of tables){
  assert.ok(script.includes('ALTER TABLE public.'+table+' ENABLE ROW LEVEL SECURITY;'))
  assert.ok(script.includes('ALTER TABLE public.'+table+' FORCE ROW LEVEL SECURITY;'))
 }
})
test('bootstrap guards precede DDL; explicit single atomic block and no destructive operations or role grants',()=>{
 assert.ok(script.indexOf("current_database() <> 'communityportal_dev'")<script.indexOf('CREATE TABLE public.'))
 assert.ok(script.indexOf("public schema is not empty")<script.indexOf('CREATE TABLE public.'))
 assert.match(script,/DO \$communityportal_bootstrap\$\nBEGIN/)
 assert.match(script,/END;\n\$communityportal_bootstrap\$;\s*$/)
 const executable=script.replace(/^\s*--.*$/gm,'')
 assert.doesNotMatch(executable,/\b(?:DROP|TRUNCATE|GRANT|CREATE ROLE|ALTER ROLE|INSERT INTO|DELETE FROM)\b/i)
 assert.equal((executable.match(/\$communityportal_bootstrap\$/g)||[]).length,2)
 assert.match(script,/c\.relrowsecurity AND c\.relforcerowsecurity\) <> 9/)
})
