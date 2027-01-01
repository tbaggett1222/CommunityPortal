/* MANAGEMENT_HOME_START */
function portalNavigationGroups(items,layout){
  
  const groups=[{label:"Community",ids:["hub","home","dashboard","profile","comments","voting","str"]},{label:"Governance",ids:["documents","comparison","risks","architecture"]},{label:"Covenant Unification",ids:["proposed"]},{label:"Management",ids:["records","admin-votes"]}];
  const result=groups.map(g=>({label:g.label,items:g.ids.flatMap(id=>items.filter(item=>item.id===id))})).filter(g=>g.items.length);
  const remaining=items.filter(item=>!groups.some(g=>g.ids.includes(item.id)));
  if(remaining.length)result.push({label:"More",items:remaining});
  return result;
}
function PortalLayoutNav({layout,horizontal,sidebarStyle,brandingSettings,user,navItems,page,activeAdminSection,navigateToPage,onLogout}){
  const h=__REACT__.createElement;
  const groups=portalNavigationGroups(navItems,layout);
  const navButton=item=>{
    const active=page===item.id||(item.id==="admin-votes"&&activeAdminSection);
    return h("button",{key:item.id,type:"button","aria-current":active?"page":undefined,onClick:()=>navigateToPage(item.id),style:{...S.navItem(active),border:"none",borderLeft:horizontal?"none":S.navItem(active).borderLeft,borderRadius:horizontal?6:0,textAlign:"left",width:horizontal?"auto":"100%",minHeight:44,whiteSpace:"normal",flexShrink:0,maxWidth:"100%",overflowWrap:"anywhere",padding:horizontal?"8px 12px":"10px 16px"}},item.icon,item.label);
  };
  const brand=h("button",{type:"button","aria-label":"Return to Community Home",onClick:()=>navigateToPage("hub"),style:{...S.sidebarTop,background:"transparent",color:C.white,border:"none",width:"100%",textAlign:"left",cursor:"pointer",font:"inherit",borderBottom:horizontal?"none":S.sidebarTop.borderBottom,padding:horizontal?"14px 20px 8px":S.sidebarTop.padding,display:"flex",alignItems:"center",gap:10,minWidth:0}},
    brandingSettings.logoUrl&&h("img",{src:brandingSettings.logoUrl,alt:"Community logo",style:{width:42,height:42,objectFit:"contain",background:C.white,padding:4,borderRadius:6}}),
    h("div",{style:{minWidth:0,overflowWrap:"anywhere"}},h("div",{style:S.sidebarLogo},brandingSettings.portalTitle),h("div",{style:S.sidebarSub},brandingSettings.portalSubtitle==="Covenant Unification"?"Community Management":brandingSettings.portalSubtitle),brandingSettings.platformName!=="CommunityPortal"&&h("div",{style:{fontSize:11,color:C.stone}},brandingSettings.platformName)));
  const account=h("div",{style:{...S.sidebarUser,borderBottom:horizontal?"none":S.sidebarUser.borderBottom,padding:horizontal?"8px 20px":S.sidebarUser.padding,overflowWrap:"anywhere"}},
    h("div",{style:{display:"flex",alignItems:"center",gap:6}},h(Icon.user),user.name),
    h("div",{style:{marginTop:4}},getUserLotDisplay(user),user.isAdmin?" · Admin":" · "+accessRoleLabel(user.accessRole)));
  const signOut=h("button",{type:"button",onClick:onLogout,style:{...S.navItem(false),minHeight:44,border:"none",padding:"7px 10px",color:C.white}},h(Icon.logout),"Sign out");
  const nav=h("nav",{key:"navigation","aria-label":"Community navigation",style:{...S.sidebarNav,display:horizontal?"flex":"block",flexWrap:"wrap",gap:4,padding:horizontal?"6px 16px 12px":S.sidebarNav.padding,overflowY:horizontal?"visible":"auto",minWidth:0}},
    ...groups.map(g=>h("div",{key:g.label||"all",style:horizontal?{display:"flex",flexWrap:"wrap",gap:4,minWidth:0}:{}},
      g.label&&!horizontal&&h("div",{style:{fontSize:10,textTransform:"uppercase",letterSpacing:1,color:C.stone,padding:"12px 16px 4px"}},g.label),...g.items.map(navButton))));
  const footer=brandingSettings.footerText&&h("div",{key:"footer-text",style:{fontSize:11,color:C.stone,padding:"0 16px 10px",overflowWrap:"anywhere"}},brandingSettings.footerText);
  return h("aside",{"data-portal-layout":layout,style:sidebarStyle},horizontal?
    [h("div",{key:"header",style:{display:"flex",alignItems:"center",flexWrap:"wrap",justifyContent:"space-between",gap:8}},brand,h("div",{style:{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,paddingRight:12}},account,signOut)),h("div",{key:"nav"},nav),footer]:
    [h("div",{key:"brand"},brand,account),nav,h("div",{key:"footer",style:S.sidebarBottom},signOut,footer)]);
}

function portalHistoryRoute(allowed,candidate){return allowed.has(candidate)?candidate:"hub";}
function PortalBreadcrumbs({page,title,navigateToPage}){
 const h=__REACT__.createElement;
 return h("nav",{"aria-label":"Breadcrumb",style:{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",minWidth:0}},
  page==="hub"?h("span",{"aria-current":"page",style:S.topbarTitle},"Community Home"):h("button",{type:"button",onClick:()=>navigateToPage("hub"),style:{...S.btn("outline"),minHeight:44}},"Community Home"),
  page!=="hub"&&h("span",{"aria-hidden":true},"/"),page!=="hub"&&h("span",{"aria-current":"page",style:S.topbarTitle},title));
}
function managementHomeTiles(navItems, adminSections, isAdmin) {
  const available = new Map([...navItems, ...adminSections].map(item => [item.id,item.label]));
  const links = ids => ids.filter(id => available.has(id)).map(id => ({id,label:available.get(id)}));
  const tiles = [
    {id:"dashboard",title:"Community Dashboard",icon:"dash",description:"Participation, outreach and governance status",ids:["dashboard"]},
    {id:"governance",title:"Governance & CC&Rs",icon:"doc",description:"Documents, assessment and optional comparison",ids:["home","documents","comparison","risks"],requiresAny:["documents","comparison","risks"]},
    {id:"unification",title:"Covenant Unification",icon:"compare",description:"Compare covenants, risks, owner feedback and campaign status",ids:["proposed"]},
    {id:"voting",title:"Voting & Community Feedback",icon:"vote",description:"Community initiatives, surveys and ballots",ids:["voting"]},
    {id:"architecture",title:"Architectural Review",icon:"home",description:"Build applications, construction progress and ACC documents",ids:["architecture"],planned:true},
    {id:"records",title:"Records Management",icon:"database",description:"Document library and version history",ids:["records"],planned:true,limited:"Private document library; secure upload connection pending."},
    {id:"finance",title:"Finance & Billing",icon:"doc",description:"Invoices, dues, expenses, budgets and taxes.",ids:[],planned:true},
    {id:"operations",title:"Maintenance & Operations",icon:"warn",description:"Work orders, contractors, inspections and maintenance records.",ids:[],planned:true},
    {id:"residents",title:"Residents & Lots",icon:"user",description:"Resident profile and voting roster",ids:isAdmin?["admin-votes"]:["profile"]},
    {id:"communications",title:"Communications",icon:"chat",description:"Community comments and feedback",ids:["comments"]},
    {id:"administration",title:"Administration Center",icon:"lock",description:"Modules, branding and database",ids:["admin-votes","admin-docs","admin-branding","admin-modules","admin-database"]}
  ];
  return tiles.flatMap(tile => {
    if (tile.requiresAny && !tile.requiresAny.some(id=>available.has(id))) return [];
    const actions=links(tile.ids).map(a=>a.id==="str"?{...a,label:"STR & CC&R voting"}:a.id==="comparison"&&a.label==="Side-by-side comparison"?{...a,label:"Compare CC&Rs"}:a);
    if (!actions.length && !(tile.planned && isAdmin)) return [];
    return [{...tile,actions,unavailable:actions.length===0}];
  });
}
function portalDocumentCategory(doc){
 const explicit=doc?.documentCategory;
 if(["ccr","acc_guidelines","building_requirements"].includes(explicit))return explicit;
 const text=[doc?.title,doc?.fileName].map(v=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ")).join(" ");
 // Only unmistakable titles or filenames are routed automatically; admin can correct.
 if(/\b(?:acc (?:guidelines?|standards?)|architectural (?:control |review |design )?(?:guidelines?|standards?))\b/.test(text))return "acc_guidelines";
 if(/\b(?:building|construction) (?:requirements?|guidelines?|standards?)\b/.test(text))return "building_requirements";
 return "ccr";
}
function governingDocumentRecords(docs){return (Array.isArray(docs)?docs:[]).filter(d=>d&&portalDocumentCategory(d)==="ccr");}
function architecturalDocumentRecords(docs){return (Array.isArray(docs)?docs:[]).filter(d=>d&&portalDocumentCategory(d)!=="ccr");}
function architecturalExternalUrl(raw){
 try{const u=new URL(String(raw||""));return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
function architecturalFileType(doc){
 const name=String(doc?.fileName||"").toLowerCase();
 if(/\.pdf$/.test(name))return "application/pdf";
 if(/\.(txt|md)$/.test(name))return "text/plain";
 if(/\.(docx?|rtf)$/.test(name))return "application/octet-stream";
 return "";
}
function ArchitecturalDocuments({docs=[],isAdmin,onClassify,navigateToPage}){
 const h=__REACT__.createElement;
 const [query,setQuery]=__REACT__.useState("");
 const [selected,setSelected]=__REACT__.useState("");
 const [category,setCategory]=__REACT__.useState("acc_guidelines");
 const [message,setMessage]=__REACT__.useState("");
 const [viewer,setViewer]=__REACT__.useState("");
 const [local,setLocal]=__REACT__.useState(null);
 const [error,setError]=__REACT__.useState("");
 const records=architecturalDocumentRecords(docs);
 const visible=records.filter(d=>[d.title,d.fileName,d.year].some(v=>String(v||"").toLowerCase().includes(query.trim().toLowerCase())));
 const selectedDoc=records.find(d=>d.id===viewer);
 const card={...S.card,margin:0,minWidth:0};
 const labels={ccr:"CC&R",acc_guidelines:"ACC Guidelines",building_requirements:"Building Requirements"};
 const external=architecturalExternalUrl(selectedDoc?.externalUrl);
 __REACT__.useEffect(()=>{
  let active=true,objectUrl="";
  setLocal(null);setError("");
  if(!selectedDoc)return;
  (async()=>{
   const type=architecturalFileType(selectedDoc);
   if(!type)throw Error("Unsupported local file format. Ask an administrator for a PDF or HTTPS link.");
   let blob=null;
   if(selectedDoc.fileDataUrl&&/^data:[a-z0-9.+/-]+(?:;charset=[a-z0-9-]+)?;base64,[a-z0-9+/=\s]+$/i.test(selectedDoc.fileDataUrl))blob=await (await fetch(selectedDoc.fileDataUrl)).blob();
   else if(selectedDoc.fileAssetKey)blob=await getCovenantAssetBlob(selectedDoc.fileAssetKey);
   if(!blob)throw Error("This original is not available in this browser.");
   if(type==="application/pdf"&&await blob.slice(0,5).text()!=="%PDF-")throw Error("The local file is not a valid PDF.");
   objectUrl=URL.createObjectURL(new Blob([blob],{type}));
   if(active)setLocal({id:selectedDoc.id,url:objectUrl,preview:type!=="application/octet-stream"});
   else URL.revokeObjectURL(objectUrl);
  })().catch(e=>{if(active)setError(e.message||"The file is unavailable.");});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
 },[selectedDoc]);
 const link=(href,label,extra={})=>h("a",{href,style:{...S.btn("outline"),display:"inline-flex",alignItems:"center",minHeight:44,textDecoration:"none"},...extra},label);
 return h("section",{"aria-label":"Architectural Review",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Architectural Review"),h("p",{style:{margin:0,color:C.muted}},"ACC guidelines and building requirements"),h("p",{style:{fontSize:13,color:C.muted}},"Reference documents from the existing owner-visible upload library. The current preview uses browser storage or an HTTPS document link; secure ACC applications, approvals and private attachments are not enabled.")),
  h("section",{style:card},h("h2",{style:S.cardTitle},"ACC document library"),
   h("label",{style:{display:"grid",gap:6,marginBottom:12}},"Search guidelines and building requirements",h("input",{type:"search",style:S.input,value:query,onChange:e=>setQuery(e.target.value),placeholder:"Search by title, file name or year"})),
   !visible.length&&h("p",{role:"status"},"No matching architectural documents. "+(isAdmin?"Upload or classify an existing record below.":"Ask your HOA administrator to add the guidelines.")),
   ...visible.map(d=>h("article",{key:d.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:14,marginBottom:10}},h("strong",{style:{color:C.forest,overflowWrap:"anywhere"}},d.title||"Untitled document"),h("p",{style:{fontSize:13,color:C.muted,margin:"6px 0"}},labels[portalDocumentCategory(d)]," · ",d.year||"Date not specified",d.fileName?" · "+d.fileName:""),h("button",{type:"button",style:S.btn("primary"),onClick:()=>setViewer(d.id)},"View original / download")))),
  selectedDoc&&h("section",{style:card,"aria-label":"Selected document"},h("h2",{style:S.cardTitle},selectedDoc.title),h("p",{style:{fontSize:13,color:C.muted}},"Open the original to review or print using your document viewer. For Word documents, download and open in your preferred application."),
   error&&h("p",{role:"status"},error),!local&&!error&&h("p",{role:"status"},"Checking local attachment…"),
   h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},local?.id===selectedDoc.id&&local.preview&&link(local.url,"Open / print original",{target:"_blank",rel:"noopener noreferrer"}),local?.id===selectedDoc.id&&link(local.url,"Download original",{download:selectedDoc.fileName||"architectural-document"}),external&&link(external,"Open external document",{target:"_blank",rel:"noopener noreferrer"}),h("button",{type:"button",style:S.btn("outline"),onClick:()=>setViewer("")},"Close"))),
  isAdmin&&h("section",{style:card},h("h2",{style:S.cardTitle},"Manage architectural documents"),h("p",{style:{color:C.muted,fontSize:13}},"Choose a record already published in Document tools. Classification changes its library and comparison eligibility, not the original file."),
   h("label",{style:{display:"grid",gap:6,marginBottom:10}},"Existing document",h("select",{style:S.select,value:selected,onChange:e=>{const id=e.target.value;setSelected(id);setCategory(portalDocumentCategory(docs.find(d=>d.id===id)));setMessage("");}},h("option",{value:""},"Select an uploaded document"),...docs.map(d=>h("option",{key:d.id,value:d.id},d.title||d.fileName||d.id)))),
   h("label",{style:{display:"grid",gap:6,marginBottom:10}},"Document type",h("select",{style:S.select,value:category,onChange:e=>setCategory(e.target.value)},...Object.entries(labels).map(([id,label])=>h("option",{key:id,value:id},label)))),
   h("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},h("button",{type:"button",style:S.btn("primary"),disabled:!selected,onClick:()=>{const result=onClassify(selected,category);setMessage(result?.error||"Document classification saved in this browser.");}},"Save document type"),h("button",{type:"button",style:S.btn("outline"),onClick:()=>navigateToPage("admin-docs")},"Upload or manage documents")),
   message&&h("p",{role:"status"},message)));
}

const ACC_DEMO_KEY="cp_acc_synthetic_workflow_v1";
const ACC_STAGES={submitted:"Submitted",under_review:"Under review",revision_requested:"Revisions requested",approved:"Approved",declined:"Declined",construction:"Under construction",inspection:"Final inspection",non_compliant:"Non-compliant build · corrective action required",site_requirements_outstanding:"Home complete · ACC site requirements outstanding",completed:"ACC cleared",withdrawn:"Withdrawn"};
const ACC_TRANSITIONS={submitted:["under_review","withdrawn"],under_review:["revision_requested","approved","declined","withdrawn"],revision_requested:["submitted","withdrawn"],approved:["construction","withdrawn"],construction:["inspection","non_compliant","site_requirements_outstanding"],inspection:["construction","non_compliant","site_requirements_outstanding","completed"],non_compliant:["construction","site_requirements_outstanding"],site_requirements_outstanding:["inspection"],completed:["site_requirements_outstanding"],declined:[],withdrawn:[]};
const ACC_ACTIONS={submitted:"Simulate resubmission",under_review:"Begin review",revision_requested:"Request revisions",approved:"Simulate approval",declined:"Simulate decline",construction:"Mark construction started / resumed",inspection:"Request final inspection",non_compliant:"Flag non-compliance",site_requirements_outstanding:"Mark home complete / site requirements outstanding",completed:"Simulate final acceptance",withdrawn:"Withdraw test submission"};
const ACC_SITE_ITEMS=["Landscaping","Driveway","Other ACC site requirements"];
const ACC_BUILDERS=["Demo Builder A","Demo Builder B","Demo Builder C"];
function newAccDemoRecord(records,now=new Date().toISOString()){
 const n=records.reduce((max,r)=>Math.max(max,Number(r.id.substring(11))||0),0)+1;
 return {id:"DEMO-BUILD-"+n,stage:"submitted",history:[{stage:"submitted",at:now}],builder:"",siteItems:[]};
}
function transitionAccDemoRecord(record,next,now=new Date().toISOString()){
 if(!ACC_TRANSITIONS[record.stage]?.includes(next))return record;
 if(next==="completed"&&record.stage==="inspection"&&record.history.at(-2)?.stage==="site_requirements_outstanding"&&record.siteItems?.length)return record;
 return {...record,stage:next,history:[...record.history,{stage:next,at:now}]};
}
function loadAccDemo(){
 try{
  const data=JSON.parse(localStorage.getItem(ACC_DEMO_KEY)||"null");
  const records=(Array.isArray(data?.records)?data.records:[]).filter(r=>r&&/^DEMO-BUILD-[1-9]\d*$/.test(r.id)&&Object.hasOwn(ACC_STAGES,r.stage)&&Array.isArray(r.history)&&r.history.length&&r.history[0].stage==="submitted"&&r.history.at(-1).stage===r.stage&&r.history.every((e,i)=>Object.hasOwn(ACC_STAGES,e.stage)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.at)&&(!i||ACC_TRANSITIONS[r.history[i-1].stage]?.includes(e.stage)))).map(r=>({id:r.id,stage:r.stage,history:r.history.map(e=>({stage:e.stage,at:e.at})),builder:ACC_BUILDERS.includes(r.builder)?r.builder:"",siteItems:ACC_SITE_ITEMS.filter(item=>Array.isArray(r.siteItems)&&r.siteItems.includes(item))}));
  const builders=Object.fromEntries(ACC_BUILDERS.map(name=>[name,["proposed","recommended","inactive"].includes(data?.builders?.[name])?data.builders[name]:"proposed"]));
  return {records,builders};
 }catch{return {records:[],builders:Object.fromEntries(ACC_BUILDERS.map(name=>[name,"proposed"]))};}
}
function ArchitecturalReviewPage({docs=[],isAdmin,onClassify,navigateToPage}){
 const h=__REACT__.createElement;
 const [tab,setTab]=__REACT__.useState("overview");
 const [demo,setDemo]=__REACT__.useState(()=>isAdmin?loadAccDemo():{records:[],builders:{}});
 const [notice,setNotice]=__REACT__.useState("");
 const card={...S.card,margin:0,minWidth:0};
 const attentionStages=["non_compliant","site_requirements_outstanding"];
 const groups={applications:["submitted","under_review","revision_requested","declined","withdrawn"],active:["approved","construction","inspection","non_compliant"],attention:attentionStages,completed:["completed","site_requirements_outstanding"]};
 const tabs=[["overview","Overview"],["applications","Build applications"],["active","Active builds"],["attention","Requirements & compliance"],["completed","Completed builds"],["builders","Recommended builders"],["documents","ACC documents"]];
 const rows=isAdmin?demo.records:[];
 const siteVerification=r=>r.stage==="inspection"&&r.history.at(-2)?.stage==="site_requirements_outstanding";
 const scoped=rows.filter(r=>tab==="completed"?(groups.completed.includes(r.stage)||siteVerification(r)):tab==="attention"?(attentionStages.includes(r.stage)||siteVerification(r)):tab==="active"?!siteVerification(r)&&groups.active.includes(r.stage):groups[tab]?.includes(r.stage));
 const persist=next=>{if(!isAdmin)return;try{localStorage.setItem(ACC_DEMO_KEY,JSON.stringify(next));setDemo(next);setNotice("Synthetic development records saved in this browser.");}catch{setNotice("Browser storage unavailable; test change was not saved.");}};
 const updateRecord=(r,patch)=>persist({...demo,records:rows.map(item=>item.id===r.id?patch:item)});
 const btn=(label,action,active=false)=>h("button",{type:"button",style:{...S.btn(active?"primary":"outline"),minHeight:44},onClick:action},label);
 return h("section",{"aria-label":"Architectural Review",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Architectural Review"),h("p",{style:{margin:0,color:C.muted}},"Build submissions, review decisions, construction progress and ACC documents")),
  h("nav",{"aria-label":"Architectural Review sections",style:{display:"flex",gap:8,flexWrap:"wrap"}},...tabs.map(([id,label])=>h("button",{key:id,type:"button","aria-current":tab===id?"page":undefined,style:{...S.btn("primary"),minHeight:44,background:tab===id?C.forest:C.white,color:tab===id?C.white:C.forest,border:"1px solid "+C.forest},onClick:()=>{setTab(id);setNotice("");}},label))),
  h("div",{role:"status",style:{...S.alert("info"),margin:0}},h("strong",null,"Development preview — synthetic records only. "),"Secure owner submissions, attachments, official approvals and shared construction tracking are not connected. Do not enter real owner or builder information."),
  notice&&h("p",{role:"status",style:{margin:0}},notice),
  tab==="overview"&&h("section",{style:card},h("h2",{style:S.cardTitle},"Construction lifecycle"),isAdmin?h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,180px),1fr))",gap:10}},...[[ "applications","Applications",rows.filter(r=>groups.applications.includes(r.stage)).length],["active","Approved / active builds",rows.filter(r=>groups.active.includes(r.stage)&&!siteVerification(r)).length],["attention","Outstanding ACC requirements / non-compliance",rows.filter(r=>attentionStages.includes(r.stage)||siteVerification(r)).length],["completed","Home complete / ACC site work open",rows.filter(r=>r.stage==="site_requirements_outstanding"||siteVerification(r)).length],["completed","ACC cleared",rows.filter(r=>r.stage==="completed").length],["documents","ACC documents",architecturalDocumentRecords(docs).length]].map(([id,label,count])=>h("button",{key:id,type:"button",style:{...S.btn("outline"),textAlign:"left",padding:16,minHeight:88},onClick:()=>setTab(id)},h("strong",{style:{display:"block",fontSize:24}},count),label))):h("p",null,"Use ACC documents to review building standards. Secure application intake and your individual status will be available after the authenticated workflow is connected."),h("p",{style:{lineHeight:1.7,color:C.muted,margin:"16px 0 0"}},"Submission → ACC review → request revisions if needed → approval → construction → final inspection → completion. Physical home completion or occupancy documentation does not establish final ACC clearance. Track outstanding site requirements such as landscaping and driveway completion separately.")),
  !!groups[tab]&&h("section",{style:card},h("h2",{style:S.cardTitle},tabs.find(t=>t[0]===tab)[1]),
    !isAdmin?h("p",null,"Secure owner applications and individual project status are not available yet."):h("div",{style:{display:"grid",gap:12}},tab==="applications"&&btn("Create synthetic new-build submission",()=>persist({...demo,records:[...rows,newAccDemoRecord(rows)]}),true),!scoped.length&&h("p",{style:{color:C.muted}},"No synthetic records in this stage."),
    ...scoped.map(r=>h("article",{key:r.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:14,display:"grid",gap:10}},h("div",{style:{display:"flex",flexWrap:"wrap",gap:10,justifyContent:"space-between"}},h("strong",null,r.id," · New build"),h("span",{style:(attentionStages.includes(r.stage)||siteVerification(r))?S.badge("#8a410a","#fff0d8"):S.badge(C.forest,C.parchmentDark)},siteVerification(r)?"Home complete · ACC site verification pending":ACC_STAGES[r.stage])),(attentionStages.includes(r.stage)||siteVerification(r))&&h("p",{style:{margin:0,color:C.muted}},(r.stage==="site_requirements_outstanding"||siteVerification(r))?"The home is complete; ACC site requirements remain open. Resolve the outstanding items and request ACC site verification.":"Resolve the outstanding requirements or compliance issues, resume construction, and request a new final inspection before ACC clearance."),
      (r.stage==="site_requirements_outstanding"||siteVerification(r))&&h("fieldset",{style:{border:"1px solid "+C.border,borderRadius:8,padding:10}},h("legend",null,"Outstanding ACC site requirements (test)"),...ACC_SITE_ITEMS.map(item=>h("label",{key:item,style:{display:"flex",gap:8,margin:"6px 0",alignItems:"center"}},h("input",{type:"checkbox",checked:r.siteItems.includes(item),onChange:e=>updateRecord(r,{...r,siteItems:e.target.checked?ACC_SITE_ITEMS.filter(x=>x===item||r.siteItems.includes(x)):r.siteItems.filter(x=>x!==item)})}),item))),
      siteVerification(r)&&r.siteItems.length>0&&h("p",{role:"status",style:{margin:0,color:C.muted}},"Clear each verified outstanding item before ACC acceptance."),
      h("label",{style:{display:"grid",gap:5}},"Synthetic builder",h("select",{style:S.select,value:r.builder,disabled:!ACC_TRANSITIONS[r.stage].length,onChange:e=>{if(e.target.value===""||ACC_BUILDERS.includes(e.target.value))updateRecord(r,{...r,builder:e.target.value});}},h("option",{value:""},"Not assigned"),...ACC_BUILDERS.map(name=>h("option",{key:name,value:name},name)))),
      h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},...ACC_TRANSITIONS[r.stage].filter(next=>!siteVerification(r)||next==="site_requirements_outstanding"||(next==="completed"&&!r.siteItems.length)).map(next=>btn(r.stage==="site_requirements_outstanding"&&next==="inspection"?"Request ACC site verification":r.stage==="completed"&&next==="site_requirements_outstanding"?"Reopen outstanding site requirements":ACC_ACTIONS[next],()=>updateRecord(r,transitionAccDemoRecord(r,next))))),
      h("details",null,h("summary",null,"Status history"),h("ol",{style:{lineHeight:1.7}},...r.history.map((e,i)=>h("li",{key:i},ACC_STAGES[e.stage]," · ",new Date(e.at).toLocaleString())))))))),
  tab==="builders"&&h("section",{style:card},h("h2",{style:S.cardTitle},"Recommended builders"),h("p",{style:{color:C.muted}},"The production directory will require approved business details, license and insurance verification, verification dates, and clear recommendation criteria. No actual builder is endorsed here."),isAdmin?h("div",{style:{display:"grid",gap:12}},...ACC_BUILDERS.map(name=>h("label",{key:name,style:{display:"grid",gap:6,border:"1px solid "+C.border,borderRadius:8,padding:12}},name,h("select",{style:S.select,value:demo.builders[name],onChange:e=>{if(["proposed","recommended","inactive"].includes(e.target.value))persist({...demo,builders:{...demo.builders,[name]:e.target.value}});}},h("option",{value:"proposed"},"Proposed (test)"),h("option",{value:"recommended"},"Recommended (test)"),h("option",{value:"inactive"},"Inactive (test)"))))):h("p",null,"No verified builder directory is published.")),
  tab==="documents"&&h(ArchitecturalDocuments,{docs,isAdmin,onClassify,navigateToPage}));
}

function RecordsManagementPage(){
 const h=__REACT__.createElement;
 return h("section",{"aria-labelledby":"records-heading",style:{display:"grid",gap:16,minWidth:0}},
  h("div",{style:{...S.card,margin:0}},h("h1",{id:"records-heading",style:{fontFamily:"Georgia,serif",fontSize:26,color:C.forest,margin:"0 0 8px"}},"Records Management"),
   h("p",{style:{color:C.muted,margin:0,lineHeight:1.6}},"Organize non-CC&R HOA documents by title and category. CC&Rs remain in Governance & CC&Rs."),
   h("div",{role:"status",style:{...S.alert("info"),marginTop:16}},h("strong",null,"Secure repository connection pending.")," Upload, review, download and printing will be available after verified login, private storage and malware scanning are connected. Do not upload confidential files to this browser-only preview.")),
  h("div",{style:{...S.card,margin:0}},h("h2",{style:S.cardTitle},"Document categories"),
   h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,230px),1fr))",gap:12}},
    ...[["Governance & policies","Bylaws, rules, resolutions, community policies"],["Architectural records","ACC guidelines, building requirements, applications"],["Meetings & correspondence","Board minutes, meeting notices, correspondence"],["Finance & taxes","Invoices, budgets, financial statements, tax records"],["Maintenance & operations","Contracts, insurance, inspections, reserve studies"],["Restricted records","Owner records, legal correspondence and other private records"]].map(([label,desc])=>h("div",{key:label,style:{border:"1px solid "+C.border,borderRadius:8,padding:14}},h("strong",{style:{color:C.forest}},label),h("p",{style:{margin:"6px 0 0",fontSize:13,color:C.muted}},desc))))));
}
function ManagementHome({brandingSettings,navItems,adminSections,isAdmin,navigateToPage}) {
 const h=__REACT__.createElement;
 const tiles=managementHomeTiles(navItems,adminSections,isAdmin);
 const activeTiles=tiles.filter(tile=>!tile.unavailable),plannedTiles=tiles.filter(tile=>tile.unavailable);
 // Cap the responsive grid at three columns without viewport-dependent state.
 const grid={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,max(220px,30%)),1fr))",gap:16,alignItems:"stretch"};
 return h("section",{"aria-labelledby":"management-home-heading",style:{display:"flex",flexDirection:"column",gap:22,minWidth:0}},
  h("header",{style:{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"6px 14px"}},
   h("h1",{id:"management-home-heading",style:{fontFamily:"Georgia,serif",fontSize:28,lineHeight:1.2,color:C.forest,margin:0,overflowWrap:"anywhere"}},brandingSettings.platformName||"CommunityPortal"),
   brandingSettings.portalTitle&&brandingSettings.portalTitle!==brandingSettings.platformName&&h("span",{style:{fontSize:14,color:C.muted,overflowWrap:"anywhere"}},brandingSettings.portalTitle)),
  h("div",{"aria-label":"Community modules",style:grid},
   ...activeTiles.map(tile=>{
    // One entry per module. Detailed links remain in the left navigation
    // and existing Administration Center tabs. Never invent an unauthorized route.
    const action=(tile.id==="governance"&&tile.actions.find(a=>a.id==="documents"))||tile.actions[0];
    return h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{minWidth:0,display:"flex"}},
     h("button",{type:"button","aria-labelledby":"module-"+tile.id,"aria-describedby":"module-description-"+tile.id,className:"portal-module-card",onClick:()=>navigateToPage(action.id),
      style:{background:C.forest,color:C.white,border:"1px solid "+C.forest,borderRadius:12,padding:"24px 16px",minWidth:0,width:"100%",minHeight:190,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,textAlign:"center",cursor:"pointer",font:"inherit",whiteSpace:"normal",overflowWrap:"anywhere"}},
      h("span",{"aria-hidden":true,style:{width:56,height:56,display:"grid",placeItems:"center",borderRadius:14,background:C.forest,border:"1px solid rgba(255,255,255,.18)",color:C.stone,fontSize:24}},h(Icon[tile.icon])),
      h("span",{id:"module-"+tile.id,style:{fontSize:17,fontWeight:700,color:C.white,lineHeight:1.3}},tile.title),
      h("span",{id:"module-description-"+tile.id,style:{color:C.parchmentDark,fontSize:13,lineHeight:1.45}},tile.description),
      tile.limited&&h("span",{style:{fontSize:11,color:C.parchmentDark,lineHeight:1.4}},"Secure upload pending")));
   })),
  plannedTiles.length>0&&h("section",{"aria-label":"Planned modules",style:{display:"grid",gap:12,marginTop:4}},h("h2",{style:{fontSize:16,margin:0,color:C.forest}},"Planned, not available yet"),
   h("div",{style:grid},...plannedTiles.map(tile=>h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{border:"1px solid "+C.border,borderRadius:12,padding:"16px 12px",minHeight:64,display:"flex",alignItems:"center",justifyContent:"center",gap:10,background:C.parchmentDark,textAlign:"center",minWidth:0}},
    h("span",{"aria-hidden":true,style:{color:C.muted,display:"grid",placeItems:"center",flexShrink:0}},h(Icon[tile.icon])),
    h("span",{id:"module-"+tile.id,style:{fontSize:14,color:C.muted,fontWeight:600,overflowWrap:"anywhere"}},tile.title))))));
}
/* MANAGEMENT_HOME_END */
