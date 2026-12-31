const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const nav=['hub','home','documents','comparison','proposed','risks','str','voting','comments','dashboard','profile'].map(id=>({id,label:id}))
const admin=['admin-votes','admin-docs','admin-branding','admin-modules','admin-database'].map(id=>({id,label:id}))
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!==false&&x!=null)})
function nodes(node,type){if(!node||typeof node!=='object')return [];return [...(node.type===type?[node]:[]),...(node.children||[]).flatMap(x=>nodes(x,type))]}
for(const file of ['app.js','src/App.tsx']){
 const raw=fs.readFileSync(path.join(root,file),'utf8')
 const block=raw.slice(raw.indexOf('/* MANAGEMENT_HOME_START */'),raw.indexOf('/* MANAGEMENT_HOME_END */'))
 const context={React:{createElement:h},import_react:{default:{createElement:h}},C:{forest:'#193C30',white:'#fff',border:'#ccc',parchmentDark:'#eee',muted:'#666',stone:'#aaa'},S:{badge:()=>({}),btn:()=>({}),alert:()=>({}),navItem:()=>({}),sidebarTop:{},sidebarUser:{},sidebarNav:{},sidebarBottom:{},select:{}},Icon:new Proxy({},{get:()=>()=>null}),getUserLotDisplay:()=>'Lot 1',accessRoleLabel:()=>'Resident'}
 const api=vm.runInNewContext(block+';({managementHomeTiles,ManagementHome,RecordsManagementPage,portalNavigationGroups})',context)
 const brand={portalTitle:'Synthetic HOA',platformName:'CommunityPortal'}
 test(file+' has only the permanent Integrated Workspace and no saved layout controls',()=>{
  assert.match(raw,/const selectedLayout="workspace"/)
  assert.doesNotMatch(raw,/LayoutPreference|LayoutAdminSettings|CompactModuleLauncher|cp_personal_layout_v1|cp_layout_settings_v1/)
  const groups=api.portalNavigationGroups(nav,'workspace')
  assert.equal(groups.length,2)
 })
 test(file+' governance card opens documents and detailed links stay in sidebar',()=>{
  const click=[],tree=api.ManagementHome({brandingSettings:brand,navItems:nav,adminSections:[],isAdmin:false,navigateToPage:id=>click.push(id)})
  const governance=nodes(tree,'article').find(x=>x.props['aria-labelledby']==='module-governance')
  const buttons=nodes(governance,'button');assert.equal(buttons.length,1)
  assert.equal(buttons[0].props.style.width,'100%')
  assert.ok(buttons[0].props.style.minHeight>=44)
  buttons[0].props.onClick();assert.deepEqual(click,['documents'])
  const groups=api.portalNavigationGroups(nav,'workspace')
  assert.ok(['home','documents','comparison','proposed','risks','str'].every(id=>groups.some(g=>g.items.some(i=>i.id===id))))
  const fallback=api.ManagementHome({brandingSettings:brand,navItems:nav.filter(x=>x.id!=='documents'),adminSections:[],isAdmin:false,navigateToPage:id=>click.push(id)})
  nodes(nodes(fallback,'article').find(x=>x.props['aria-labelledby']==='module-governance'),'button')[0].props.onClick()
  assert.equal(click.at(-1),'home')
  assert.ok(!nodes(tree,'article').some(x=>x.props['aria-labelledby']==='module-records'))
 })
 test(file+' separate records route is full-admin gated and no browser file upload is exposed',()=>{
  const routes=[...nav,{id:'records',label:'Records Management'}]
  const tiles=api.managementHomeTiles(routes,admin,true)
  assert.deepEqual(Array.from(tiles.find(t=>t.id==='records').actions,a=>a.id),['records'])
  assert.ok(tiles.find(t=>t.id==='administration').actions.some(a=>a.id==='admin-docs'))
  assert.match(raw,/page === "records" && canEditBranding\(user,adminAccessGrades,adminAccessEntries\)/)
  const page=api.RecordsManagementPage();assert.equal(nodes(page,'input').length,0);assert.equal(nodes(page,'form').length,0)
 })
}
