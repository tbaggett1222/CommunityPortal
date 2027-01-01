const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const all=['hub','home','documents','comparison','proposed','risks','str','voting','profile','comments','dashboard','architecture'].map(id=>({id,label:id}))
const admin=['admin-votes','admin-docs','admin-branding','admin-modules','admin-database'].map(id=>({id,label:id}))
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!==false&&x!=null)})
const c={React:{createElement:h},import_react:{default:{createElement:h}},C:{forest:'#1c3a2e',forestLight:'#2a5240',stone:'#c4a882',white:'#fff',border:'#ccc',parchmentDark:'#eee',muted:'#666'},S:{badge:()=>({}),btn:()=>({})},Icon:new Proxy({},{get:()=>()=>null})}
function nodes(node,type){if(!node||typeof node!=='object')return [];return [...(node.type===type?[node]:[]),...(node.children||[]).flatMap(x=>nodes(x,type))]}
for(const file of ['app.js','src/App.tsx']){
 const raw=fs.readFileSync(path.join(root,file),'utf8')
 const block=raw.slice(raw.indexOf('/* MANAGEMENT_HOME_START */'),raw.indexOf('/* MANAGEMENT_HOME_END */'))
 const themeStart=raw.indexOf(file==='app.js'?'var THEME_PRESETS =':'let THEME_PRESETS =')
 const themeEnd=raw.indexOf(file==='app.js'?'var normalizeThemePresetId =':'let normalizeThemePresetId =',themeStart)
 const themes=vm.runInNewContext(raw.slice(themeStart,themeEnd)+';THEME_PRESETS')
 const palette={...c.C};
 const api=vm.runInNewContext(block+';({managementHomeTiles,ManagementHome,portalDocumentCategory,governingDocumentRecords,architecturalDocumentRecords,architecturalExternalUrl,architecturalFileType,ArchitecturalReviewPage,ArchitecturalDocuments,newAccDemoRecord,transitionAccDemoRecord,loadAccDemo,ACC_TRANSITIONS,portalHistoryRoute,PortalBreadcrumbs})', {...c,C:palette,URL,React:{createElement:h,useState:v=>[v,()=>{}],useEffect:()=>{}},import_react:{default:{createElement:h,useState:v=>[v,()=>{}],useEffect:()=>{}}}})
 test(file+' starts at the hub and preserves existing page routing',()=>{
  assert.match(raw,/\[page, setPage\].*\("hub"\)/)
  assert.match(raw,/id:"hub", label:"Community Home"/)
  assert.match(raw,/page === "hub" &&/)
  assert.match(raw,/page === "home" &&/)
  assert.match(raw,/page === "admin-votes"/)
  assert.match(raw,/page === "documents"/)
  assert.match(raw,/setPage\("hub"\);/)
 })
 test(file+' tiles respect existing enabled pages and administrator restrictions',()=>{
  const resident=api.managementHomeTiles(all,[],false)
  assert.deepEqual(Array.from(resident,x=>x.id),['dashboard','governance','unification','voting','architecture','residents','communications'])
  assert.ok(resident.every(t=>t.actions.every(a=>all.some(x=>x.id===a.id))))
  assert.equal(api.managementHomeTiles(all.filter(x=>!['documents','comparison','proposed','risks','str','voting','dashboard','comments','architecture'].includes(x.id)),[],false).length,1)
  const limited=api.managementHomeTiles(all,admin.slice(0,2),true)
  assert.equal(limited.find(t=>t.id==='administration').actions.some(a=>a.id==='admin-database'),false)
  const full=api.managementHomeTiles([...all,{id:'records',label:'Records Management'}],admin,true)
  assert.equal(full.find(t=>t.id==='finance').unavailable,true)
  assert.equal(full.find(t=>t.id==='records').actions[0].id,'records')
  assert.equal(full.find(t=>t.id==='administration').actions.some(a=>a.id==='admin-database'),true)
 })
 test(file+' architectural classification separates existing uploads and preserves overrides',()=>{
  const docs=[{id:'a',title:'2008 CC&R'},{id:'b',title:'ACC Guidelines',fileName:'ACC.pdf'},{id:'c',title:'General',fileName:'Building Requirements.pdf'},{id:'d',title:'ACC Guidelines',documentCategory:'ccr'},{id:'e',title:'Unknown',documentCategory:'acc_guidelines'}]
  assert.deepEqual(Array.from(api.governingDocumentRecords(docs),d=>d.id),['a','d'])
  assert.deepEqual(Array.from(api.architecturalDocumentRecords(docs),d=>d.id),['b','c','e'])
  assert.equal(api.architecturalExternalUrl('javascript:alert(1)'),'')
  assert.equal(api.architecturalExternalUrl('https://user:secret@example.test/file'),'')
  assert.equal(api.architecturalExternalUrl('https://example.test/acc.pdf'),'https://example.test/acc.pdf')
  assert.equal(api.architecturalFileType({fileName:'a.HTML'}),'')
  assert.equal(api.architecturalFileType({fileName:'a.PDF'}),'application/pdf')
  const tree=api.ArchitecturalDocuments({docs,isAdmin:false,navigateToPage:()=>{}})
  const printed=JSON.stringify(tree);assert.match(printed,/Building Requirements/);assert.doesNotMatch(printed,/2008 CC&R|Manage architectural documents/)
  const adminTree=api.ArchitecturalDocuments({docs,isAdmin:true,navigateToPage:()=>{}})
  assert.match(JSON.stringify(adminTree),/Save document type/)
  assert.match(raw,/page === "architecture" &&/)
 })
 test(file+' synthetic construction lifecycle cannot bypass review or final inspection',()=>{
  const first=api.newAccDemoRecord([]);assert.equal(first.id,"DEMO-BUILD-1")
  assert.equal(api.newAccDemoRecord([first]).id,"DEMO-BUILD-2")
  assert.equal(api.transitionAccDemoRecord(first,"completed"),first)
  let r=first
  for(const next of ["under_review","revision_requested","submitted","under_review","approved","construction","inspection","construction","inspection","completed"]) r=api.transitionAccDemoRecord(r,next)
  assert.equal(r.stage,"completed");assert.equal(r.history.length,11)
  assert.equal(api.transitionAccDemoRecord(r,"construction"),r)
  let deficient=first;for(const next of ["under_review","revision_requested","submitted","under_review","approved","construction","non_compliant","construction","inspection","non_compliant"])deficient=api.transitionAccDemoRecord(deficient,next)
  assert.equal(deficient.stage,"non_compliant");assert.equal(api.transitionAccDemoRecord(deficient,"completed"),deficient)
  deficient=api.transitionAccDemoRecord(deficient,"construction");deficient=api.transitionAccDemoRecord(deficient,"inspection");assert.equal(api.transitionAccDemoRecord(deficient,"completed").stage,"completed")
  const completedHome=api.transitionAccDemoRecord(r,"site_requirements_outstanding");assert.equal(completedHome.stage,"site_requirements_outstanding");assert.equal(api.transitionAccDemoRecord(completedHome,"completed"),completedHome);assert.equal(api.transitionAccDemoRecord(api.transitionAccDemoRecord(completedHome,"inspection"),"completed").stage,"completed")
  assert.equal(api.transitionAccDemoRecord(api.transitionAccDemoRecord(first,"under_review"),"construction").stage,"under_review")
  assert.equal(api.portalHistoryRoute(new Set(["hub","architecture"]),"admin-docs"),"hub")
  assert.equal(api.portalHistoryRoute(new Set(["hub","architecture"]),"architecture"),"architecture")
  const clicks=[];const crumb=api.PortalBreadcrumbs({page:"architecture",title:"Architectural Review",navigateToPage:id=>clicks.push(id)})
  nodes(crumb,"button")[0].props.onClick();assert.deepEqual(clicks,["hub"])
  assert.match(raw,/history.pushState/)
  assert.match(raw,/addEventListener\("popstate"/)
  assert.match(raw,/desktopNavCollapsed/)
 })
 test(file+' architectural preview persists only synthetic workflow and blocks resident management',()=>{
  let stored=null,states=[],index=0
  const react={createElement:h,useEffect:()=>{},useState:v=>{const i=index++;if(!(i in states))states[i]=typeof v==="function"?v():v;return [states[i],next=>{states[i]=typeof next==="function"?next(states[i]):next}]}}
  const scope={...c,S:{...c.S,alert:()=>({}),select:{},card:{},cardTitle:{}},React:react,import_react:{default:react},localStorage:{getItem:()=>stored,setItem:(key,value)=>{assert.equal(key,"cp_acc_synthetic_workflow_v1");stored=value}},URL}
  const view=vm.runInNewContext(block+';ArchitecturalReviewPage',scope)
  const render=isAdmin=>{index=0;return view({docs:[],isAdmin,navigateToPage:()=>{}})}
  const click=(tree,label)=>{const b=nodes(tree,"button").find(x=>x.children.includes(label));assert.ok(b,label);b.props.onClick()}
  click(render(true),"Build applications");click(render(true),"Create synthetic new-build submission")
  assert.match(stored,/DEMO-BUILD-1/);click(render(true),"Begin review");click(render(true),"Request revisions");click(render(true),"Simulate resubmission");click(render(true),"Begin review");click(render(true),"Simulate approval")
  click(render(true),"Active builds");click(render(true),"Mark construction started / resumed");click(render(true),"Flag non-compliance");click(render(true),"Requirements & compliance");assert.match(JSON.stringify(render(true)),/Non-compliant build/);assert.ok(!nodes(render(true),"button").some(b=>b.children.includes("Simulate final acceptance")));click(render(true),"Mark construction started / resumed");click(render(true),"Active builds");click(render(true),"Request final inspection");click(render(true),"Flag non-compliance");click(render(true),"Mark construction started / resumed");click(render(true),"Request final inspection");click(render(true),"Simulate final acceptance")
  click(render(true),"Completed builds");assert.match(JSON.stringify(render(true)),/DEMO-BUILD-1/)
  states=[];click(render(true),"Completed builds");assert.match(JSON.stringify(render(true)),/DEMO-BUILD-1/)
  click(render(true),"Reopen outstanding site requirements");assert.match(JSON.stringify(render(true)),/Home complete · ACC site requirements outstanding/);const landscaping=nodes(render(true),"label").find(x=>x.children.includes("Landscaping"));nodes(landscaping,"input")[0].props.onChange({target:{checked:true}});assert.match(stored,/"siteItems":\["Landscaping"\]/);click(render(true),"Requirements & compliance");assert.match(JSON.stringify(render(true)),/DEMO-BUILD-1/);assert.ok(!nodes(render(true),"button").some(b=>b.children.includes("Simulate final acceptance")));click(render(true),"Request ACC site verification");click(render(true),"Completed builds");assert.match(JSON.stringify(render(true)),/Home complete · ACC site verification pending/);assert.ok(!nodes(render(true),"button").some(b=>b.children.includes("Simulate final acceptance")));const verifyLandscaping=nodes(render(true),"label").find(x=>x.children.includes("Landscaping"));nodes(verifyLandscaping,"input")[0].props.onChange({target:{checked:false}});click(render(true),"Simulate final acceptance");
  states=[];click(render(false),"Build applications");assert.doesNotMatch(JSON.stringify(render(false)),/Create synthetic|DEMO-BUILD-1/)
  click(render(false),"Recommended builders");assert.doesNotMatch(JSON.stringify(render(false)),/Demo Builder A/)
 })
 test(file+' active widgets follow all theme palettes with readable text and icons',()=>{
  const contrast=(a,b)=>{
   const lum=hex=>{const rgb=hex.slice(1).match(/.{2}/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
   const la=lum(a),lb=lum(b);return (Math.max(la,lb)+.05)/(Math.min(la,lb)+.05)
  };
  const original={...palette};
  try{
   for(const theme of Object.values(themes)){
    Object.assign(palette,theme.colors)
    const tree=api.ManagementHome({brandingSettings:{portalTitle:'Synthetic HOA'},navItems:[...all,{id:'records',label:'Records Management'}],adminSections:admin,isAdmin:true,navigateToPage:()=>{}})
    const buttons=nodes(tree,'button');assert.equal(buttons.length,9)
    for(const b of buttons){
     assert.equal(b.props.style.background,theme.colors.forest)
     const spans=nodes(b,'span'),icon=spans.find(x=>x.props['aria-hidden']),title=spans.find(x=>x.props.id===b.props['aria-labelledby']),desc=spans.find(x=>x.props.id===b.props['aria-describedby'])
     assert.equal(title.props.style.color,theme.colors.white)
     assert.equal(icon.props.style.color,theme.colors.stone)
     assert.ok(contrast(title.props.style.color,b.props.style.background)>=4.5,theme.id+' title')
     assert.ok(contrast(desc.props.style.color,b.props.style.background)>=4.5,theme.id+' description')
     assert.ok(contrast(icon.props.style.color,icon.props.style.background)>=3,theme.id+' icon')
    }
    const planned=nodes(tree,'article').find(x=>x.props['aria-labelledby']==='module-finance')
    assert.equal(planned.props.style.background,theme.colors.parchmentDark);assert.equal(nodes(planned,'button').length,0)
   }
  }finally{Object.assign(palette,original)}
 })
 test(file+' rendered controls are navigable and planned modules have no fake buttons',()=>{
  const clicks=[];const tree=api.ManagementHome({brandingSettings:{portalTitle:'Synthetic HOA',platformName:'CommunityPortal'},navItems:[...all,{id:'records',label:'Records Management'}],adminSections:admin,isAdmin:true,navigateToPage:id=>clicks.push(id)})
  const cards=nodes(tree,'article');assert.equal(cards.length,11)
  const planned=cards.find(x=>x.props['aria-labelledby']==='module-finance')
  assert.equal(nodes(planned,'button').length,0)
  const buttons=nodes(tree,'button');assert.ok(buttons.every(b=>b.props.style.minHeight>=44))
  for(const b of buttons)b.props.onClick()
  assert.equal(buttons.length,9)
  assert.ok(clicks.includes('architecture')&&clicks.includes('documents')&&clicks.includes('admin-votes')&&clicks.includes('comments')&&clicks.includes('records')&&clicks.includes('voting')&&clicks.includes('proposed'))
  assert.ok(clicks.every(id=>[...all,...admin,{id:'records'}].some(a=>a.id===id)))
  const grid=nodes(tree,'div').find(x=>x.props['aria-label']==='Community modules')
  assert.match(grid.props.style.gridTemplateColumns,/max\(220px,30%\)/)
  assert.equal(new Set(buttons.map(b=>b.props.style.minHeight)).size,1)
 })
}
