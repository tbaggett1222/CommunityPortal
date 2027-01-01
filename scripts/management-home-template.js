/* MANAGEMENT_HOME_START */
function portalNavigationGroups(items,layout){
  
  const groups=[{label:"Community",ids:["hub","home","dashboard","profile","comments","voting","str"]},{label:"Governance",ids:["documents","comparison","risks"]},{label:"Covenant Unification",ids:["proposed"]},{label:"Management",ids:["records","admin-votes"]}];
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
  const brand=h("div",{style:{...S.sidebarTop,borderBottom:horizontal?"none":S.sidebarTop.borderBottom,padding:horizontal?"14px 20px 8px":S.sidebarTop.padding,display:"flex",alignItems:"center",gap:10,minWidth:0}},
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

function managementHomeTiles(navItems, adminSections, isAdmin) {
  const available = new Map([...navItems, ...adminSections].map(item => [item.id,item.label]));
  const links = ids => ids.filter(id => available.has(id)).map(id => ({id,label:available.get(id)}));
  const tiles = [
    {id:"dashboard",title:"Community Dashboard",icon:"dash",description:"Participation, outreach and governance status",ids:["dashboard"]},
    {id:"governance",title:"Governance & CC&Rs",icon:"doc",description:"Documents, assessment and optional comparison",ids:["home","documents","comparison","risks"],requiresAny:["documents","comparison","risks"]},
    {id:"unification",title:"Covenant Unification",icon:"compare",description:"Compare covenants, risks, owner feedback and campaign status",ids:["proposed"]},
    {id:"voting",title:"Voting & Community Feedback",icon:"vote",description:"Community initiatives, surveys and ballots",ids:["voting"]},
    {id:"architecture",title:"Architectural Review",icon:"home",description:"ACC guidelines, building requirements, applications and approvals.",ids:[],planned:true},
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
