// Local-only preparation. No network, git commands, commits or uploads.
// Inspect and verify the result privately before any publication.
const fs=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const files=['src/App.tsx','app.js']
const catalog=JSON.stringify(require('../config/admin-support-topics.json'))
const template=fs.readFileSync(path.join(__dirname,'admin-support-ui-template.js'),'utf8').trim()
function prepare(text,file){
 const swap=(a,b)=>{if(text.split(a).length!==2)throw Error('Unexpected frontend structure: '+file);text=text.replace(a,()=>b)}
 for(const [name,empty] of [['LEGACY_SAMPLE_COMMENT_KEYS','new Set()'],['RETIRED_LOT_NUMBER_REPLACEMENTS','Object.freeze({})']]){
  const pat=new RegExp('((?:const|let|var) '+name+'\\s*=\\s*)[\\s\\S]*?;','g')
  if([...text.matchAll(pat)].length!==1)throw Error('Unexpected seed structure: '+file)
  text=text.replace(pat,(_m,prefix)=>prefix+empty+';')
 }
 text=text.replaceAll('Falling Waters','Example Community')
 if(!text.includes('// ADMIN_SUPPORT_UI_START')){
  swap('["ai","AI","Design-only provider settings; live execution unavailable"]','["ai","AI","Design-only provider settings; live execution unavailable"],\n  ["support","Administration Support","Administrator-only local guides and planned AI advisory support"]')
  swap('communications:"Community communications"}','communications:"Community communications",administration_support:"Administration support"}')
  swap('insights:true,ai:false},mode:','insights:true,ai:false,support:false},mode:')
  swap('[newRoute("claude",task)]','[newRoute(task==="administration_support"?"grok":"claude",task)]')
  swap('function AdminModulesPage(','// ADMIN_SUPPORT_UI_START\n// ADMIN_SUPPORT_UI_END\nfunction AdminModulesPage(')
  swap('{ id:"admin-database", label:"Database & Backup" }','{ id:"admin-database", label:"Database & Backup" }, { id:"admin-support", label:"AI Support" }')
  swap('"admin-modules":"Administrator module and AI settings",','"admin-modules":"Administrator module and AI settings",\n    "admin-support":"AI Administration Support",')
  if(file.endsWith('.tsx'))swap('{page === "admin-modules" && canEditBranding','{page === "admin-support" && canEditBranding(user,adminAccessGrades,adminAccessEntries) && <AdminSupportPanel settings={moduleSettings} onNavigate={navigateToPage}/>}\n          {page === "admin-modules" && canEditBranding')
  else swap('), page === "admin-modules" && canEditBranding','), page === "admin-support" && canEditBranding(user,adminAccessGrades,adminAccessEntries) && import_react.default.createElement(AdminSupportPanel,{settings:moduleSettings,onNavigate:navigateToPage}), page === "admin-modules" && canEditBranding')
 }
 const marker=/\/\/ ADMIN_SUPPORT_UI_START[\s\S]*?\/\/ ADMIN_SUPPORT_UI_END/g
 if([...text.matchAll(marker)].length!==1)throw Error('Unexpected support marker: '+file)
 return text.replace(marker,()=>template.replace('__SUPPORT_CATALOG__',()=>catalog).replaceAll('__REACT__',file.endsWith('.tsx')?'React':'import_react.default'))
}
function main(){
 const flag=process.argv[2]||'--check'
 if(!['--check','--apply'].includes(flag)||process.argv.length>3)throw Error('Use --check or --apply')
 const results=files.map(file=>{const target=path.join(root,file),before=fs.readFileSync(target,'utf8'),after=prepare(before,file);return {file,target,before,after}})
 for(const item of results)console.log(item.file+': '+(item.before===item.after?'prepared':'local cleanup and/or support wiring pending'))
 if(flag==='--apply'){
  for(const item of results)if(item.before!==item.after)fs.writeFileSync(item.target,item.after)
  console.log('Local candidate prepared. Review the full private diff, imported lot mapping, tests and data exposure before publication. No git or network action was taken.')
 }else if(results.some(x=>x.before!==x.after))process.exitCode=2
}
if(require.main===module)try{main()}catch(e){console.error(e.message);process.exitCode=1}
module.exports={prepare}
