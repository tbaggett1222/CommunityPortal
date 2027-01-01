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
 const api=vm.runInNewContext(block+';({managementHomeTiles,ManagementHome,portalDocumentCategory,governingDocumentRecords,architecturalDocumentRecords,architecturalExternalUrl,architecturalFileType,ArchitecturalReviewPage,ArchitecturalDocuments,newAccDemoRecord,transitionAccDemoRecord,loadAccDemo,loadAccSampleRecords,ACC_SAMPLE_CASES,ACC_TRANSITIONS,accRequired,accNext,accPolicy,accDeadline,portalHistoryRoute,PortalBreadcrumbs})', {...c,C:palette,URL,React:{createElement:h,useState:v=>[v,()=>{}],useEffect:()=>{}},import_react:{default:{createElement:h,useState:v=>[v,()=>{}],useEffect:()=>{}}}})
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
  let r=api.transitionAccDemoRecord(first,"under_review")
  assert.equal(api.transitionAccDemoRecord(r,"preliminary_approved"),r)
  assert.equal(api.transitionAccDemoRecord(r,"approved"),r)
  const advance=(record,next)=>api.transitionAccDemoRecord({...record,checked:[...record.checked,...api.accRequired(record)]},next)
  for(const next of ["preliminary_approved","final_submitted","final_review","approved"])r=advance(r,next)
  assert.equal(r.stage,"approved")
  assert.equal(api.transitionAccDemoRecord(r,"construction"),r)
  assert.equal(api.transitionAccDemoRecord(r,"authorized"),r)
  r=advance(r,"authorized");r=advance(r,"construction");r=advance(r,"site_requirements_outstanding")
  assert.equal(r.homeComplete,true);assert.ok(r.siteItems.includes("Landscaping"))
  r=advance(r,"site_verification");assert.equal(advance(r,"completed").stage,"site_verification")
  r=advance({...r,siteItems:[]},"completed");assert.equal(r.stage,"completed")
  r=advance(r,"site_requirements_outstanding");assert.equal(r.homeComplete,true);assert.ok(!r.checked.includes("Final ACC inspection"))
  let improvement=api.newAccDemoRecord([],undefined,"improvement",api.accPolicy({version:3,drivewayMonths:3}))
  improvement=advance(improvement,"under_review");assert.equal(advance(improvement,"preliminary_approved").stage,"under_review")
  improvement=advance(improvement,"approved");assert.equal(improvement.stage,"approved")
  assert.equal(improvement.policy.version,3)
  assert.equal(api.accDeadline("2026-11-30",3),"2027-02-28")
  assert.equal(api.accDeadline("2026-02-30",3),"")
  assert.equal(api.accDeadline("2026-11-30",0),"")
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
  const scope={...c,S:{...c.S,alert:()=>({}),select:{},card:{},cardTitle:{}},React:react,import_react:{default:react},localStorage:{getItem:()=>stored,setItem:(key,value)=>{assert.equal(key,"cp_acc_synthetic_workflow_v2");stored=value}},URL}
  const view=vm.runInNewContext(block+';ArchitecturalReviewPage',scope)
  const render=isAdmin=>{index=0;return view({docs:[],isAdmin,navigateToPage:()=>{}})}
  const click=(tree,label)=>{const b=nodes(tree,"button").find(x=>x.children.includes(label));assert.ok(b,label);b.props.onClick()}
  // Re-render between checkbox changes so the test models user interactions.
  const checkAll=()=>{while(true){const field=nodes(render(true),"fieldset").find(x=>nodes(x,"legend").some(l=>l.children.includes("Required checklist (simulate verified materials)")));const input=field&&nodes(field,"input").find(x=>!x.props.checked);if(!input)break;input.props.onChange({target:{checked:true}})}}
  click(render(true),"ACC configuration")
  const driveway=nodes(render(true),"label").find(l=>l.children.includes("Driveway deadline after actual occupancy"))
  nodes(driveway,"select")[0].props.onChange({target:{value:"3"}})
  click(render(true),"New build applications");click(render(true),"Create synthetic new-build submission")
  assert.match(stored,/DEMO-BUILD-1/);click(render(true),"Begin review");assert.ok(!nodes(render(true),"button").some(b=>b.children.includes("Approve preliminary design (test)")))
  checkAll();click(render(true),"Approve preliminary design (test)");click(render(true),"Submit final design (test)");click(render(true),"Begin final review");checkAll();click(render(true),"Approve design (test)");checkAll();click(render(true),"Record construction authorization (test)")
  click(render(true),"Active builds");click(render(true),"Mark construction started / resumed");click(render(true),"Mark complete / ACC requirements open")
  click(render(true),"Completed builds");assert.match(JSON.stringify(render(true)),/Home complete · ACC requirements outstanding/)
  assert.match(stored,/"drivewayMonths":3/)
  click(render(true),"Requirements & compliance");click(render(true),"Request ACC site verification");checkAll()
  assert.ok(!nodes(render(true),"button").some(b=>b.children.includes("Simulate final acceptance")))
  for(const label of ["Landscaping","Driveway","Other ACC site requirements"]){const item=nodes(render(true),"label").find(l=>nodes(l,"span").some(s=>s.children.includes(label)));nodes(item,"input")[0].props.onChange({target:{checked:false}})}
  click(render(true),"Simulate final acceptance");click(render(true),"Completed builds");assert.match(JSON.stringify(render(true)),/ACC cleared/)
  click(render(true),"Home improvements");click(render(true),"Create synthetic improvement submission");assert.match(stored,/"type":"improvement"/)
  states=[];click(render(false),"New build applications");assert.doesNotMatch(JSON.stringify(render(false)),/Create synthetic|DEMO-BUILD-1/)
  click(render(false),"Builder directory");assert.doesNotMatch(JSON.stringify(render(false)),/Demo Builder A/)
  assert.ok(!nodes(render(false),"button").some(b=>b.children.includes("ACC configuration")))

 })
 test(file+' sample project generator covers every stage without modifying manually created records',()=>{
  const now="2027-01-01T12:00:00.000Z",manual=api.newAccDemoRecord([],now)
  const loaded=api.loadAccSampleRecords([manual],now)
  assert.equal(loaded.length,23);assert.equal(loaded[0],manual)
  assert.equal(new Set(loaded.map(r=>r.id)).size,23)
  assert.equal(new Set(loaded.slice(1).map(r=>r.sampleKey)).size,22)
  assert.deepEqual(Array.from(new Set(loaded.slice(1).map(r=>r.stage))).sort(),Object.keys(api.ACC_TRANSITIONS).sort())
  assert.equal(loaded.filter(r=>r.type==="improvement").length,4)
  const within=loaded.find(r=>r.sampleKey==="new-outstanding"),overdue=loaded.find(r=>r.sampleKey==="new-overdue")
  for(const r of [within,overdue]){assert.equal(r.homeComplete,true);assert.equal(r.coRecorded,true);assert.equal(r.stage,"site_requirements_outstanding");assert.equal(api.accNext(r).includes("completed"),false)}
  assert.ok(api.accDeadline(within.occupancyDate,within.policy.landscapeMonths)>now.slice(0,10))
  assert.ok(api.accDeadline(overdue.occupancyDate,overdue.policy.drivewayMonths)<now.slice(0,10))
  assert.ok(loaded.every(r=>r.history.every((e,i)=>!i||e.at>=r.history[i-1].at&&api.ACC_TRANSITIONS[r.history[i-1].stage].includes(e.stage))))
  const updated=loaded.map(r=>r.sampleKey==="new-submitted"?api.transitionAccDemoRecord(r,"under_review",now):r)
  const again=api.loadAccSampleRecords(updated,now)
  assert.equal(again.length,23);assert.equal(again.find(r=>r.sampleKey==="new-submitted").stage,"under_review")
 })
 test(file+' sample controls preserve manual test records and config after browser reload',()=>{
  let stored=null,states=[],index=0,confirmed=false
  const react={createElement:h,useState:v=>{const i=index++;if(!(i in states))states[i]=typeof v==="function"?v():v;return [states[i],next=>{states[i]=next}]}}
  const scope={...c,S:{...c.S,alert:()=>({}),select:{},card:{},cardTitle:{}},React:react,import_react:{default:react},localStorage:{getItem:()=>stored,setItem:(_,value)=>{stored=value}},window:{confirm:()=>confirmed},URL}
  const view=vm.runInNewContext(block+';ArchitecturalReviewPage',scope)
  const render=isAdmin=>{index=0;return view({docs:[],isAdmin,navigateToPage:()=>{}})}
  const click=label=>{const b=nodes(render(true),"button").find(x=>x.children.includes(label));assert.ok(b,label);b.props.onClick()}
  click("New build applications");click("Create synthetic new-build submission");click("ACC Dashboard")
  const original=JSON.parse(stored)
  click("Load sample projects");assert.equal(JSON.parse(stored).records.length,23)
  assert.deepEqual(JSON.parse(stored).policy,original.policy)
  states=[];assert.match(JSON.stringify(render(true)),/22 \/ 22 sample projects loaded/)
  assert.equal(nodes(render(true),"button").find(b=>b.children.includes("Sample projects loaded")).props.disabled,true)
  click("Requirements & compliance");assert.match(JSON.stringify(render(true)),/Overdue · review required/)
  click("ACC Dashboard");click("Remove generated samples");assert.equal(JSON.parse(stored).records.length,23)
  confirmed=true;click("Remove generated samples");assert.deepEqual(JSON.parse(stored).records.map(({sampleKey,...r})=>r),original.records)
  states=[];assert.doesNotMatch(JSON.stringify(render(false)),/Load sample projects|Remove generated samples|DEMO-BUILD/)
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
