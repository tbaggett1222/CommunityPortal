// Keep the checked-in browser runtime and React source on the same public catalog.
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');
const template=fs.readFileSync(path.join(__dirname,'database-preference-ui-template.js'),'utf8').trim();
const catalog=JSON.stringify(require('../config/database-providers.json'));
for(const [file,react] of [['src/App.tsx','React'],['app.js','import_react.default']]){
 const target=path.join(root,file);const text=fs.readFileSync(target,'utf8');const block=template.replace('__DATABASE_CATALOG__',catalog).replaceAll('__REACT__',react);
 const re=/\/\/ DATABASE_PREFERENCE_UI_START[\s\S]*?\/\/ DATABASE_PREFERENCE_UI_END/;
 if(!re.test(text))throw Error('Missing database preference UI marker in '+file);
 fs.writeFileSync(target,text.replace(re,()=>block));
}
