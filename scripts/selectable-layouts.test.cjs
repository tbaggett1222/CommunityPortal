const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const nav=['hub','home','documents','comparison','proposed','risks','str','comments','dashboard','profile'].map(id=>({id,label:id}))
const admin=['admin-votes','admin-docs','admin-branding','admin-modules','admin-database'].map(id=>({id,label:id}))
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!==false&&x!=null)})
const component=x=>({createElement:h,useState:fn=>[typeof fn==='function'?fn():fn,()=>{}],useEffect:()=>{}})
function nodes(node,type){if(!node||typeof node!=='object')return [];return [...(node.type===type?[node]:[]),...(node.children||[]).flatMap(x=>nodes(x,type))]}
for(const file of ['app.js','src/App.tsx']){
 const raw=fs.readFileSync(path.join(root,file),'utf8')
 const block=raw.slice(raw.indexOf('/* MANAGEMENT_HOME_START */'),raw.indexOf('/* MANAGEMENT_HOME_END */'))
 const memory=new Map()
 const context={React:component(),import_react:{default:component()},C:{forest:'#193C30',white:'#fff',border:'#ccc',parchmentDark:'#eee',muted:'#666',stone:'#aaa'},S:{badge:()=>({}),btn:()=>({}),navItem:()=>({}),sidebarTop:{},sidebarUser:{},sidebarNav:{},sidebarBottom:{},select:{}},Icon:new Proxy({},{get:()=>()=>null}),getUserLotDisplay:()=>'Lot 1',accessRoleLabel:()=>'Resident',localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}}
 const api=vm.runInNewContext(block+';({normalizePortalLayouts,resolvePortalLayout,portalLayoutPreferenceKey,readPortalLayoutSetting,writePortalLayoutSetting,portalNavigationGroups,ManagementHome,PortalLayoutNav,LayoutPreference,LayoutAdminSettings})',context)
 const brand={portalTitle:'Synthetic HOA',platformName:'CommunityPortal'},user={userId:'alpha',name:'Synthetic Resident',isAdmin:false}
 test(file+' defaults, invalid values, override precedence and administrator enforcement',()=>{
  const d=api.normalizePortalLayouts(null);assert.equal(d.admin,'workspace');assert.equal(d.resident,'horizontal')
  assert.equal(api.resolvePortalLayout({admin:'invalid',resident:'toString'},true,'bad'),'workspace')
  assert.equal(api.resolvePortalLayout({allowPersonal:false},false,'executive'),'horizontal')
  assert.equal(api.resolvePortalLayout({},true,'executive'),'executive')
  assert.equal(api.resolvePortalLayout({resident:'workspace'},false,''),'workspace')
  assert.match(raw,/if\(!canEditBranding\(user,adminAccessGrades,adminAccessEntries\)\)return \{error:"Full admin access required\."\}/)
  assert.match(raw,/if\(!layoutSettings.allowPersonal\|\|!user/)
 })
 test(file+' preferences are browser local, role and user separated and removable',()=>{
  const a=api.portalLayoutPreferenceKey(user),b=api.portalLayoutPreferenceKey({...user,userId:'beta'}),c=api.portalLayoutPreferenceKey({...user,isAdmin:true})
  assert.notEqual(a,b);assert.notEqual(a,c);assert.equal(api.portalLayoutPreferenceKey(null),null)
  assert.equal(api.writePortalLayoutSetting(a,'executive'),true);assert.equal(api.readPortalLayoutSetting(a),'executive')
  assert.equal(api.readPortalLayoutSetting(b),null);assert.equal(api.readPortalLayoutSetting(c),null)
  api.writePortalLayoutSetting(a,null);assert.equal(api.readPortalLayoutSetting(a),null)
  assert.equal(api.LayoutPreference({settings:{allowPersonal:false},user}),null)
  const pref=api.LayoutPreference({settings:{allowPersonal:true},user,personal:'workspace',onChange:()=>{}})
  assert.equal(nodes(pref,'select')[0].props.value,'workspace');assert.equal(nodes(pref,'option').length,4)
  const editor=api.LayoutAdminSettings({settings:{},onSave:()=>({message:'saved'})});assert.equal(nodes(editor,'select').length,2)
 })
 test(file+' embeds visible view control beside the community heading rather than relying on the toolbar',()=>{
  const pref=api.LayoutPreference({settings:{allowPersonal:true},user,personal:'',onChange:()=>{}})
  const home=api.ManagementHome({brandingSettings:brand,navItems:nav,adminSections:[],isAdmin:false,navigateToPage:()=>{},layout:'horizontal',layoutControl:pref})
  const header=nodes(home,'header')[0]
  assert.equal(nodes(header,'select').length,1)
  assert.equal(nodes(header,'select')[0].props.id,'personal-layout')
  assert.equal(nodes(header,'label')[0].children[0],'Change view')
  assert.equal(nodes(header,'option')[0].children[0],'Default: Horizontal Navigation')
  assert.match(raw,/width:isMobile\|\|horizontalLayout\?"100%":0,maxWidth:"100%",minWidth:0/)
  assert.match(raw,/layoutControl[:=]/)
 })
 test(file+' all layouts preserve route permissions, and horizontal and workspace nav remain distinct',()=>{
  for(const layout of ['executive','horizontal','workspace']){
   const clicks=[]
   const tree=api.PortalLayoutNav({layout,horizontal:layout==='horizontal',sidebarStyle:{},brandingSettings:brand,user,navItems:nav,page:'hub',navigateToPage:id=>clicks.push(id),onLogout:()=>clicks.push('logout')})
   assert.equal(tree.props['data-portal-layout'],layout)
   nodes(tree,'button').forEach(b=>b.props.onClick());assert.equal(clicks.length,nav.length+1)
   assert.ok(clicks.every(id=>id==='logout'||nav.some(n=>n.id===id)))
   const groups=api.portalNavigationGroups(nav,layout)
   assert.equal(groups.length,layout==='workspace'?2:1)
   const home=api.ManagementHome({brandingSettings:brand,navItems:nav,adminSections:[],isAdmin:false,navigateToPage:()=>{},layout,totalLots:200,stats:{registeredUsers:2,engagedUsers:0,totalVotesCast:0}})
   const cards=nodes(home,'article')
   assert.ok(cards.every(c=>!['module-finance','module-administration'].includes(c.props['aria-labelledby'])))
   assert.equal(nodes(home,'div').some(n=>n.props['aria-label']==='Community overview metrics'),layout==='executive')
   const noDashboard=api.ManagementHome({brandingSettings:brand,navItems:nav.filter(n=>n.id!=='dashboard'),adminSections:[],isAdmin:false,navigateToPage:()=>{},layout,totalLots:200,stats:{registeredUsers:2}})
   assert.equal(nodes(noDashboard,'div').some(n=>n.props['aria-label']==='Community overview metrics'),false)
   const adminHome=api.ManagementHome({brandingSettings:brand,navItems:nav,adminSections:admin,isAdmin:true,navigateToPage:()=>{},layout})
   assert.equal(nodes(nodes(adminHome,'article').find(c=>c.props['aria-labelledby']==='module-finance'),'button').length,0)
  }
 })
}
