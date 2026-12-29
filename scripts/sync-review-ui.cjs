const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..'),template=fs.readFileSync(path.join(__dirname,'review-ui-template.js'),'utf8')
const domains=require('../config/covenant-risk-domains.json')
for(const [file,react,state,effect] of [['app.js','import_react.default','import_react.useState','import_react.useEffect'],['src/App.tsx','React','useState','useEffect']]){
 const p=path.join(root,file),original=fs.readFileSync(p,'utf8')
 const block=template.slice(template.indexOf('/* REVIEW_UI_START */'),template.indexOf('/* REVIEW_UI_END */')+'/* REVIEW_UI_END */'.length).replace('__DOMAINS__',JSON.stringify(domains)).replaceAll('__REACT__',react).replaceAll('__STATE__',state).replaceAll('__EFFECT__',effect)
 const result=original.replace(/\/\* REVIEW_UI_START \*\/[\s\S]*?\/\* REVIEW_UI_END \*\//,block)
 if(!original.includes('/* REVIEW_UI_START */'))throw Error('Missing UI block '+file)
 if(process.argv.includes('--check')){if(result!==original)throw Error('Review UI out of sync: '+file)}
 else fs.writeFileSync(p,result)
}
