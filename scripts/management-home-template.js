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

const ACC_DEMO_KEY="cp_acc_synthetic_workflow_v2";
const ACC_STAGES={submitted:"Preliminary / improvement application submitted",under_review:"Application under review",revision_requested:"Revisions requested",preliminary_approved:"Preliminary design approved",final_submitted:"Final design submitted",final_review:"Final design under review",final_revision:"Final design revisions requested",approved:"Design approved — authorization pending",authorized:"Construction authorized",declined:"Declined",construction:"Under construction",inspection:"Final ACC inspection",non_compliant:"Corrective action required",site_requirements_outstanding:"Home complete · ACC requirements outstanding",site_verification:"Home complete · ACC site verification pending",completed:"ACC cleared",withdrawn:"Withdrawn"};
const ACC_TRANSITIONS={submitted:["under_review","withdrawn"],under_review:["revision_requested","preliminary_approved","approved","declined","withdrawn"],revision_requested:["submitted","withdrawn"],preliminary_approved:["final_submitted","withdrawn"],final_submitted:["final_review","withdrawn"],final_review:["final_revision","approved","declined","withdrawn"],final_revision:["final_submitted","withdrawn"],approved:["authorized","withdrawn"],authorized:["construction","withdrawn"],construction:["inspection","non_compliant","site_requirements_outstanding"],inspection:["construction","non_compliant","site_requirements_outstanding","completed"],non_compliant:["construction","site_requirements_outstanding"],site_requirements_outstanding:["site_verification"],site_verification:["site_requirements_outstanding","completed"],completed:["site_requirements_outstanding"],declined:[],withdrawn:[]};
const ACC_ACTIONS={submitted:"Simulate resubmission",under_review:"Begin review",revision_requested:"Request revisions",preliminary_approved:"Approve preliminary design (test)",final_submitted:"Submit final design (test)",final_review:"Begin final review",final_revision:"Request final revisions",approved:"Approve design (test)",authorized:"Record construction authorization (test)",declined:"Simulate decline",construction:"Mark construction started / resumed",inspection:"Request final inspection",non_compliant:"Flag non-compliance",site_requirements_outstanding:"Mark complete / ACC requirements open",site_verification:"Request ACC site verification",completed:"Simulate final acceptance",withdrawn:"Withdraw test submission"};
const ACC_ITEMS={preliminary:["Architectural schematics","Site plan and setbacks","Driveway / septic / tree information","Application checklist"],final:["Final architectural and site plans","Exterior colors and materials","Landscape plan","Builder licensing and insurance","Signed construction agreement"],improvement:["Project description","Plans / specifications / photographs","Contractor information (if required)"],authorization:["ACC written construction authorization","Required government permits (or documented not applicable)"],site:["Landscaping","Driveway","Other ACC site requirements"],inspection:["Final ACC inspection","No outstanding ACC requirements verified","Final compliance letter"]};
const ACC_BUILDERS=["Demo Builder A","Demo Builder B","Demo Builder C"];
const ACC_DEFAULT_POLICY={version:1,preliminary:ACC_ITEMS.preliminary,final:ACC_ITEMS.final,improvement:ACC_ITEMS.improvement,authorization:ACC_ITEMS.authorization,site:ACC_ITEMS.site,inspection:ACC_ITEMS.inspection,landscapeMonths:0,drivewayMonths:0};
function accPolicy(raw){
 const out={version:Number.isSafeInteger(raw?.version)&&raw.version>0?raw.version:1};
 for(const [key,items] of Object.entries(ACC_ITEMS))out[key]=Array.isArray(raw?.[key])?items.filter(item=>raw[key].includes(item)):[...items];
 // Authorization and inspection gates cannot be turned off in the preview.
 out.authorization=[...ACC_ITEMS.authorization];out.inspection=[...ACC_ITEMS.inspection];
 for(const key of ["landscapeMonths","drivewayMonths"])out[key]=Number.isInteger(raw?.[key])&&raw[key]>=0&&raw[key]<=36?raw[key]:0;
 return out;
}
function newAccDemoRecord(records,now=new Date().toISOString(),type="new_build",policy=ACC_DEFAULT_POLICY){
 const n=records.reduce((max,r)=>Math.max(max,Number(r.id.substring(11))||0),0)+1;
 return {id:"DEMO-BUILD-"+n,type:type==="improvement"?"improvement":"new_build",stage:"submitted",history:[{stage:"submitted",at:now}],builder:"",policy:accPolicy(policy),checked:[],siteItems:[],occupancyDate:"",homeComplete:false,coRecorded:false};
}
function accRequired(r){
 const stage=r.stage;
 if(["submitted","under_review","revision_requested"].includes(stage))return r.policy[r.type==="improvement"?"improvement":"preliminary"];
 if(["preliminary_approved","final_submitted","final_review","final_revision"].includes(stage))return r.policy.final;
 if(stage==="approved")return r.policy.authorization;
 if(["inspection","site_verification"].includes(stage))return r.policy.inspection;
 return [];
}
function accNext(r){
 return (ACC_TRANSITIONS[r.stage]||[]).filter(next=>{
  if(r.stage==="under_review"&&(next==="approved"||next==="preliminary_approved")&&next!==(r.type==="improvement"?"approved":"preliminary_approved"))return false;
  if(["preliminary_approved","approved","authorized","completed"].includes(next)&&accRequired(r).some(item=>!r.checked.includes(item)))return false;
  if(next==="completed"&&r.siteItems.length)return false;
  if(r.homeComplete&&["construction","non_compliant"].includes(next))return false;
  return true;
 });
}
function transitionAccDemoRecord(record,next,now=new Date().toISOString()){
 if(!accNext(record).includes(next))return record;
 const physical=record.homeComplete||next==="site_requirements_outstanding"||next==="completed";
 return {...record,stage:next,homeComplete:physical,checked:next==="site_requirements_outstanding"||next==="non_compliant"||next==="construction"?record.checked.filter(item=>!ACC_ITEMS.inspection.includes(item)):record.checked,siteItems:next==="site_requirements_outstanding"?[...record.policy.site]:record.siteItems,history:[...record.history,{stage:next,at:now}]};
}
function accDeadline(date,months){
 if(!date||!months||!/^\d{4}-\d{2}-\d{2}$/.test(date))return "";
 const d=new Date(date+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return "";
 const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);
}
const ACC_SAMPLE_REVIEW=["under_review","preliminary_approved","final_submitted","final_review","approved"];
const ACC_SAMPLE_ACTIVE=[...ACC_SAMPLE_REVIEW,"authorized","construction"];
const ACC_SAMPLE_IMPROVEMENT=["under_review","approved","authorized","construction"];
const ACC_SAMPLE_CASES=Object.freeze([
 {key:"new-submitted",title:"New home — preliminary application",path:[]},
 {key:"new-review",title:"New home — ACC review underway",path:["under_review"]},
 {key:"new-revisions",title:"New home — revise site plan",path:["under_review","revision_requested"]},
 {key:"new-preliminary",title:"New home — preliminary design approved",path:ACC_SAMPLE_REVIEW.slice(0,2)},
 {key:"new-final-submitted",title:"New home — final design submitted",path:ACC_SAMPLE_REVIEW.slice(0,3)},
 {key:"new-final-review",title:"New home — final review underway",path:ACC_SAMPLE_REVIEW.slice(0,4)},
 {key:"new-final-revisions",title:"New home — revise final materials",path:[...ACC_SAMPLE_REVIEW.slice(0,4),"final_revision"]},
 {key:"new-approved",title:"New home — design approved, permit pending",path:ACC_SAMPLE_REVIEW},
 {key:"new-authorized",title:"New home — construction authorized",path:ACC_SAMPLE_ACTIVE.slice(0,-1)},
 {key:"new-construction",title:"New home — active construction",path:ACC_SAMPLE_ACTIVE},
 {key:"new-inspection",title:"New home — awaiting final inspection",path:[...ACC_SAMPLE_ACTIVE,"inspection"]},
 {key:"new-corrective",title:"New home — construction corrective action",path:[...ACC_SAMPLE_ACTIVE,"non_compliant"]},
 {key:"new-outstanding",title:"Home complete — landscaping within deadline",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding"],occupancyDays:30,open:["Landscaping"]},
 {key:"new-overdue",title:"Home complete — driveway overdue",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding"],occupancyDays:180,open:["Driveway"]},
 {key:"new-site-verification",title:"Home complete — corrective work verified, final review pending",path:[...ACC_SAMPLE_ACTIVE,"site_requirements_outstanding","site_verification"],occupancyDays:90,open:[]},
 {key:"new-cleared",title:"Home complete — final ACC clearance",path:[...ACC_SAMPLE_ACTIVE,"inspection","completed"],occupancyDays:60},
 {key:"new-declined",title:"New home — design declined",path:["under_review","declined"]},
 {key:"new-withdrawn",title:"New home — application withdrawn",path:["withdrawn"]},
 {key:"improve-submitted",title:"Deck addition — application submitted",type:"improvement",path:[]},
 {key:"improve-revisions",title:"Exterior renovation — revisions requested",type:"improvement",path:["under_review","revision_requested"]},
 {key:"improve-active",title:"Home improvement — authorized and underway",type:"improvement",path:ACC_SAMPLE_IMPROVEMENT},
 {key:"improve-cleared",title:"Home improvement — complete and ACC cleared",type:"improvement",path:[...ACC_SAMPLE_IMPROVEMENT,"inspection","completed"]}
]);
function accSampleCase(key){return ACC_SAMPLE_CASES.find(item=>item.key===key);}
function loadAccSampleRecords(existing,now=new Date().toISOString()){
 const stamp=Date.parse(now);
 if(!Number.isFinite(stamp))throw Error("Invalid test date");
 const dayAt=days=>new Date(stamp-days*86400000).toISOString();
 const records=[...existing];
 for(const scenario of ACC_SAMPLE_CASES){
  if(records.some(record=>record.sampleKey===scenario.key))continue;
  // Independent illustrative policy, not the HOA's saved configuration.
  const policy=accPolicy({...ACC_DEFAULT_POLICY,landscapeMonths:12,drivewayMonths:3});
  const initialAge=(scenario.occupancyDays||0)+Math.max(15,scenario.path.length+1)+(scenario.occupancyDays?120:0);
  let record=newAccDemoRecord(records,dayAt(initialAge),scenario.type||"new_build",policy);
  for(let i=0;i<scenario.path.length;i++){
   const next=scenario.path[i];
   // Only mark evidence when the actual transition requires it.
   if(["preliminary_approved","approved","authorized","completed"].includes(next))record={...record,checked:[...new Set([...record.checked,...accRequired(record)])]};
   const at=dayAt(Math.max(0,initialAge-Math.floor(initialAge*(i+1)/scenario.path.length)));
   const advanced=transitionAccDemoRecord(record,next,at);
   if(advanced===record)throw Error("Invalid sample lifecycle: "+scenario.key);
   record=advanced;
  }
  records.push({...record,sampleKey:scenario.key,builder:scenario.path.includes("authorized")?ACC_BUILDERS[records.length%ACC_BUILDERS.length]:"",siteItems:scenario.open??record.siteItems,coRecorded:record.homeComplete&&record.type==="new_build",occupancyDate:scenario.occupancyDays?dayAt(scenario.occupancyDays).slice(0,10):""});
 }
 return records;
}

function loadAccDemo(){
 try{
  const data=JSON.parse(localStorage.getItem(ACC_DEMO_KEY)||"null");
  const records=(Array.isArray(data?.records)?data.records:[]).filter(r=>r&&/^DEMO-BUILD-[1-9]\d*$/.test(r.id)&&["new_build","improvement"].includes(r.type)&&Object.hasOwn(ACC_STAGES,r.stage)&&Array.isArray(r.history)&&r.history.length&&r.history[0].stage==="submitted"&&r.history.at(-1).stage===r.stage&&r.history.every((e,i)=>Object.hasOwn(ACC_STAGES,e.stage)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.at)&&(!i||ACC_TRANSITIONS[r.history[i-1].stage]?.includes(e.stage)))).map(r=>({id:r.id,type:r.type,sampleKey:accSampleCase(r.sampleKey)?.key||"",stage:r.stage,history:r.history.map(e=>({stage:e.stage,at:e.at})),builder:ACC_BUILDERS.includes(r.builder)?r.builder:"",policy:accPolicy(r.policy),checked:Object.values(ACC_ITEMS).flat().filter(item=>Array.isArray(r.checked)&&r.checked.includes(item)),siteItems:ACC_ITEMS.site.filter(item=>Array.isArray(r.siteItems)&&r.siteItems.includes(item)),occupancyDate:accDeadline(r.occupancyDate,1)?r.occupancyDate:"",homeComplete:r.homeComplete===true||r.history.some(e=>["site_requirements_outstanding","completed"].includes(e.stage)),coRecorded:r.coRecorded===true}));
  return {records,policy:accPolicy(data?.policy)};
 }catch{return {records:[],policy:accPolicy(ACC_DEFAULT_POLICY)};}
}
function ArchitecturalReviewPage({docs=[],isAdmin,onClassify,navigateToPage}){
 const h=__REACT__.createElement;
 const [tab,setTab]=__REACT__.useState("overview");
 const [demo,setDemo]=__REACT__.useState(()=>isAdmin?loadAccDemo():{records:[],policy:accPolicy(ACC_DEFAULT_POLICY)});
 const [notice,setNotice]=__REACT__.useState("");
 const card={...S.card,margin:0,minWidth:0};
 const applicationStages=["submitted","under_review","revision_requested","preliminary_approved","final_submitted","final_review","final_revision","approved","declined","withdrawn"];
 const groups={applications:r=>r.type==="new_build"&&applicationStages.includes(r.stage),improvements:r=>r.type==="improvement"&&applicationStages.includes(r.stage),active:r=>!r.homeComplete&&["authorized","construction","inspection","non_compliant"].includes(r.stage),attention:r=>["non_compliant","site_requirements_outstanding","site_verification"].includes(r.stage),completed:r=>r.homeComplete};
 const tabs=[["overview","ACC Dashboard"],["applications","New build applications"],["improvements","Home improvements"],["active","Active builds"],["attention","Requirements & compliance"],["completed","Completed builds"],["builders","Builder directory"],["documents","ACC documents"],["reports","ACC reports"],...(isAdmin?[["configuration","ACC configuration"]]:[])];
 const rows=isAdmin?demo.records:[];
 const scoped=rows.filter(groups[tab]||(()=>false));
 const sampleCount=rows.filter(r=>accSampleCase(r.sampleKey)).length;
 const persist=next=>{if(!isAdmin)return;try{localStorage.setItem(ACC_DEMO_KEY,JSON.stringify(next));setDemo(next);setNotice("Synthetic development records saved in this browser.");}catch{setNotice("Browser storage unavailable; test change was not saved.");}};
 const updateRecord=(r,patch)=>persist({...demo,records:rows.map(item=>item.id===r.id?patch:item)});
 const btn=(label,action,active=false,disabled=false)=>h("button",{type:"button",style:{...S.btn(active?"primary":"outline"),minHeight:44},onClick:action,disabled},label);
 const setPolicy=patch=>persist({...demo,policy:accPolicy({...demo.policy,...patch,version:demo.policy.version+1})});
 const today=new Date().toISOString().slice(0,10);
 const itemStatus=(r,item)=>{if(!r.siteItems.includes(item))return "Verified / not open";const due=accDeadline(r.occupancyDate,item==="Landscaping"?r.policy.landscapeMonths:item==="Driveway"?r.policy.drivewayMonths:0);return due?(due<today?"Overdue · review required":"Outstanding")+" · due "+due:"Outstanding · due date not configured";};
 const toggle=(r,key,item,checked)=>updateRecord(r,{...r,[key]:checked?[...new Set([...r[key],item])]:r[key].filter(x=>x!==item)});
 return h("section",{"aria-label":"Architectural Review",style:{display:"grid",gap:16,minWidth:0}},
  h("header",{style:card},h("h1",{style:{fontFamily:"Georgia,serif",fontSize:28,color:C.forest,margin:"0 0 8px"}},"Architectural Review"),h("p",{style:{margin:0,color:C.muted}},"Applications, construction progress and ACC compliance")),
  h("nav",{"aria-label":"Architectural Review sections",style:{display:"flex",gap:8,flexWrap:"wrap"}},...tabs.map(([id,label])=>h("button",{key:id,type:"button","aria-current":tab===id?"page":undefined,style:{...S.btn("primary"),minHeight:44,background:tab===id?C.forest:C.white,color:tab===id?C.white:C.forest,border:"1px solid "+C.forest},onClick:()=>{setTab(id);setNotice("");}},label))),
  h("div",{role:"status",style:{...S.alert("info"),margin:0}},h("strong",null,"Development preview — synthetic records only. "),"Secure owner submissions, private attachment uploads, shared records and official approvals are not connected. Do not enter real owner or builder information. Earlier synthetic records are retained separately; start a new test for the expanded workflow."),
  notice&&h("p",{role:"status",style:{margin:0}},notice),
  tab==="overview"&&isAdmin&&h("section",{style:card,"aria-label":"Sample ACC projects"},h("h2",{style:S.cardTitle},"Try the ACC workflow"),h("p",{style:{color:C.muted,marginTop:0}},"Load 22 fictional projects covering every lifecycle stage, including home improvements, construction authorization, completed homes with outstanding or overdue site work, and final clearance. Sample deadlines are illustrative; your HOA configuration is not changed."),h("div",{style:{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}},btn(sampleCount===ACC_SAMPLE_CASES.length?"Sample projects loaded":"Load sample projects",()=>persist({...demo,records:loadAccSampleRecords(rows)}),true,sampleCount===ACC_SAMPLE_CASES.length),sampleCount>0&&btn("Remove generated samples",()=>{if(window.confirm("Remove generated sample projects and their test changes? Manually created test records will remain."))persist({...demo,records:rows.filter(r=>!accSampleCase(r.sampleKey))});}),h("span",{role:"status",style:{color:C.muted}},sampleCount+" / "+ACC_SAMPLE_CASES.length+" sample projects loaded"))),
  tab==="overview"&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC workspaces"),h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:12}},...tabs.filter(([id])=>id!=="overview").map(([id,label])=>h("button",{key:id,type:"button",style:{...S.btn("primary"),background:C.forest,color:C.white,textAlign:"center",padding:18,minHeight:100,whiteSpace:"normal"},onClick:()=>setTab(id)},h("strong",{style:{display:"block",fontSize:16}},label),isAdmin&&groups[id]?h("span",{style:{display:"block",marginTop:6}},rows.filter(groups[id]).length+" test records"):id==="documents"?h("span",null,architecturalDocumentRecords(docs).length+" reference documents"):null))),h("p",{style:{lineHeight:1.6,color:C.muted,margin:"16px 0 0"}},"Design approval is not construction authorization. Physical completion and occupancy are distinct from final ACC clearance; track outstanding requirements independently.")),
  !!groups[tab]&&h("section",{style:card},h("h2",{style:S.cardTitle},tabs.find(t=>t[0]===tab)[1]),!isAdmin?h("p",null,"Secure owner applications and individual project status are not available yet. Review the ACC documents for application instructions."):h("div",{style:{display:"grid",gap:12}},
   ["applications","improvements"].includes(tab)&&btn(tab==="applications"?"Create synthetic new-build submission":"Create synthetic improvement submission",()=>persist({...demo,records:[...rows,newAccDemoRecord(rows,new Date().toISOString(),tab==="improvements"?"improvement":"new_build",demo.policy)]}),true),
   !scoped.length&&h("p",{style:{color:C.muted}},"No synthetic records in this section."),
   ...scoped.map(r=>h("article",{key:r.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:14,display:"grid",gap:10}},
    h("div",{style:{display:"flex",flexWrap:"wrap",gap:10,justifyContent:"space-between"}},h("strong",null,r.id," · ",r.type==="new_build"?"New build":"Home improvement"),h("span",{style:groups.attention(r)?S.badge("#8a410a","#fff0d8"):S.badge(C.forest,C.parchmentDark)},ACC_STAGES[r.stage])),
    accSampleCase(r.sampleKey)&&h("strong",{style:{color:C.forest}},accSampleCase(r.sampleKey).title),
    h("p",{style:{margin:0,color:C.muted,fontSize:13}},r.sampleKey?"Generated sample · illustrative checklist and deadlines":"Application checklist version "+r.policy.version+" · synthetic property record"),
    accRequired(r).length>0&&h("fieldset",{style:{border:"1px solid "+C.border,borderRadius:8,padding:10}},h("legend",null,"Required checklist (simulate verified materials)"),...accRequired(r).map(item=>h("label",{key:item,style:{display:"flex",gap:8,margin:"6px 0"}},h("input",{type:"checkbox",checked:r.checked.includes(item),onChange:e=>toggle(r,"checked",item,e.target.checked)}),item))),
    r.homeComplete&&h("div",{style:{display:"grid",gap:8}},h("strong",null,"Physical project complete — separate from ACC clearance"),r.type==="new_build"&&h("label",null,h("input",{type:"checkbox",checked:r.coRecorded,onChange:e=>updateRecord(r,{...r,coRecorded:e.target.checked})})," Synthetic Certificate of Occupancy recorded"),r.type==="new_build"&&h("label",{style:{display:"grid",gap:5}},"Synthetic actual occupancy date (not CO date)",h("input",{type:"date",style:S.input,value:r.occupancyDate,onChange:e=>updateRecord(r,{...r,occupancyDate:accDeadline(e.target.value,1)?e.target.value:""})}))),
    groups.attention(r)&&r.homeComplete&&h("fieldset",{style:{border:"1px solid "+C.border,borderRadius:8,padding:10}},h("legend",null,"Outstanding ACC requirements (test)"),...r.policy.site.map(item=>h("label",{key:item,style:{display:"grid",gridTemplateColumns:"auto 1fr",gap:8,margin:"8px 0"}},h("input",{type:"checkbox",checked:r.siteItems.includes(item),onChange:e=>toggle(r,"siteItems",item,e.target.checked)}),h("span",null,item,h("small",{style:{display:"block",color:C.muted}},itemStatus(r,item)))))),
    h("label",{style:{display:"grid",gap:5}},"Synthetic builder",h("select",{style:S.select,value:r.builder,disabled:!ACC_TRANSITIONS[r.stage].length,onChange:e=>{if(e.target.value===""||ACC_BUILDERS.includes(e.target.value))updateRecord(r,{...r,builder:e.target.value});}},h("option",{value:""},"Not assigned"),...ACC_BUILDERS.map(name=>h("option",{key:name,value:name},name)))),
    h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},...accNext(r).map(next=>btn(r.stage==="completed"&&next==="site_requirements_outstanding"?"Reopen outstanding ACC requirements":ACC_ACTIONS[next],()=>updateRecord(r,transitionAccDemoRecord(r,next))))),
    h("details",null,h("summary",null,"Status history"),h("ol",{style:{lineHeight:1.7}},...r.history.map((e,i)=>h("li",{key:i},ACC_STAGES[e.stage]," · ",new Date(e.at).toLocaleString())))))))),
  tab==="configuration"&&isAdmin&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC configuration — synthetic template v"+demo.policy.version),h("p",null,"Select required checklist items and deadlines for future test applications. Existing records retain their original template version. No community rules are assumed; verify the adopted guidelines before setting deadlines."),...["preliminary","final","improvement","site"].map(key=>h("fieldset",{key,style:{border:"1px solid "+C.border,borderRadius:8,padding:12,marginBottom:10}},h("legend",null,{preliminary:"Preliminary application",final:"Final design application",improvement:"Home improvement application",site:"Site requirements"}[key]),...ACC_ITEMS[key].map(item=>h("label",{key:item,style:{display:"flex",gap:8,margin:"6px 0"}},h("input",{type:"checkbox",checked:demo.policy[key].includes(item),onChange:e=>setPolicy({[key]:e.target.checked?[...demo.policy[key],item]:demo.policy[key].filter(x=>x!==item)})}),item)))),...["landscapeMonths","drivewayMonths"].map(key=>h("label",{key,style:{display:"grid",gap:6,marginBottom:10}},(key==="landscapeMonths"?"Landscaping":"Driveway")+" deadline after actual occupancy",h("select",{style:S.select,value:demo.policy[key],onChange:e=>setPolicy({[key]:Number(e.target.value)})},h("option",{value:0},"Not configured"),...Array.from({length:36},(_,i)=>h("option",{key:i+1,value:i+1},(i+1)+" months"))))),h("p",{style:{color:C.muted,fontSize:13}},"Authorization and final inspection evidence remain mandatory. Fees, approved exceptions, custom evidence and notifications require the secure backend.")),
  tab==="builders"&&h("section",{style:card},h("h2",{style:S.cardTitle},"Builder & Contractor Directory"),h("p",{style:{color:C.muted}},"A neutral directory, not an HOA recommendation. Verified licenses, insurance and business details require secure records."),isAdmin?ACC_BUILDERS.map(name=>h("p",{key:name},name," — synthetic / not verified")):h("p",null,"No verified directory is published.")),
  tab==="reports"&&h("section",{style:card},h("h2",{style:S.cardTitle},"ACC status report"),!isAdmin?h("p",null,"Reports are restricted to authorized reviewers."):h("div",{style:{display:"grid",gap:10}},h("p",null,"Synthetic records — ",rows.length," projects"),...rows.map(r=>h("div",{key:r.id,style:{borderBottom:"1px solid "+C.border,padding:8}},h("strong",null,r.id," · ",ACC_STAGES[r.stage]),accSampleCase(r.sampleKey)&&h("p",null,accSampleCase(r.sampleKey).title),h("p",null,r.siteItems.length?r.siteItems.map(item=>item+": "+itemStatus(r,item)).join("; "):"No open site checklist items recorded."))),btn("Print synthetic report",()=>window.print()))),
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
