const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const catalog=require('../config/covenant-risk-domains.json')
const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props,children})
for(const file of ['app.js','src/App.tsx'])test(file+' shows all risk domains as unassessed before secure AI publication',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..',file),'utf8')
 const block=source.slice(source.indexOf('/* REVIEW_UI_START */'),source.indexOf('/* REVIEW_UI_END */'))
 const React={createElement:h}
 const result=vm.runInNewContext(block+';({COVENANT_RISK_DOMAINS,ReviewRiskCoverage,reviewApiBase})',{
  React,import_react:{default:React},C:{border:'#aaa',muted:'#777',ink:'#111',parchmentDark:'#ddd'},S:{card:{},cardTitle:{},badge:()=>({})},URL,window:{}
 })
 assert.deepEqual(JSON.parse(JSON.stringify(result.COVENANT_RISK_DOMAINS)),catalog)
 const tree=JSON.stringify(result.ReviewRiskCoverage({}))
 for(const d of Object.values(catalog))assert.ok(tree.includes(d.title))
 assert.equal((tree.match(/Not assessed/g)||[]).length,11)
 assert.equal(result.reviewApiBase(),'')
 const reviewed=JSON.stringify(result.ReviewRiskCoverage({review:{risks:[{id:'title_sales',severity:'high',coverage:'candidate',findings:[{analysis:'Example'}]}]},isDraft:true}))
 assert.ok(reviewed.includes('HIGH — AI assessment'));assert.ok(reviewed.includes('not published'))
})
