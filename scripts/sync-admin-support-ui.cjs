const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const tpl=fs.readFileSync(path.join(__dirname,'admin-support-ui-template.js'),'utf8').trim()
const data=JSON.stringify(require('../config/admin-support-topics.json'))
for(const [file,react] of [['src/App.tsx','React'],['app.js','import_react.default']]){
 const target=path.join(root,file),text=fs.readFileSync(target,'utf8')
 const block=tpl.replace('__SUPPORT_CATALOG__',()=>data).replaceAll('__REACT__',react)
 const re=/\/\/ ADMIN_SUPPORT_UI_START[\s\S]*?\/\/ ADMIN_SUPPORT_UI_END/
 if(!re.test(text))throw Error('Missing support UI marker in '+file)
 fs.writeFileSync(target,text.replace(re,()=>block))
}
