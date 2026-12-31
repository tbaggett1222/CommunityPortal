const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const template=fs.readFileSync(path.join(__dirname,'management-home-template.js'),'utf8').trim()
for(const [file,react] of [['app.js','import_react.default'],['src/App.tsx','React']]){
 const p=path.join(root,file),original=fs.readFileSync(p,'utf8')
 const block=template.replaceAll('__REACT__',react)
 if(!original.includes('/* MANAGEMENT_HOME_START */'))throw Error('Missing management home block: '+file)
 const result=original.replace(/\/\* MANAGEMENT_HOME_START \*\/[\s\S]*?\/\* MANAGEMENT_HOME_END \*\//,()=>block)
 if(process.argv.includes('--check')){if(result!==original)throw Error('Management home out of sync: '+file)}
 else fs.writeFileSync(p,result)
}
