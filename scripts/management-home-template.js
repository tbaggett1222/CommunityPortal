/* MANAGEMENT_HOME_START */
const PORTAL_LAYOUT_OPTIONS = [
  {id:"executive",label:"Executive Dashboard"},
  {id:"horizontal",label:"Horizontal Navigation"},
  {id:"workspace",label:"Integrated Workspace"},
  {id:"compact",label:"Compact Module Launcher"}
];
const PORTAL_LAYOUT_KEY="cp_layout_settings_v1";
function validPortalLayout(value){return PORTAL_LAYOUT_OPTIONS.some(option=>option.id===value);}
function normalizePortalLayouts(value){
  return {admin:validPortalLayout(value?.admin)?value.admin:"workspace",resident:validPortalLayout(value?.resident)?value.resident:"horizontal",allowPersonal:typeof value?.allowPersonal==="boolean"?value.allowPersonal:true};
}
function resolvePortalLayout(settings,isAdmin,personal){
  const normalized=normalizePortalLayouts(settings);
  return normalized.allowPersonal&&validPortalLayout(personal)?personal:normalized[isAdmin?"admin":"resident"];
}
function portalLayoutPreferenceKey(user){
  return user?.userId?"cp_personal_layout_v1:"+encodeURIComponent(String(user.userId))+":"+(user.isAdmin?"admin":"resident"):null;
}
function readPortalLayoutSetting(key){
  try{return key?JSON.parse(localStorage.getItem(key)):null;}catch{return null;}
}
function writePortalLayoutSetting(key,value){
  if(!key)return false;
  try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
function LayoutPreference({settings,user,onChange,personal,error}){
  const h=__REACT__.createElement;
  if(!settings.allowPersonal||!portalLayoutPreferenceKey(user))return null;
  return h("div",{style:{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,minWidth:0,maxWidth:"100%"}},
    h("label",{htmlFor:"personal-layout",style:{color:C.forest,fontSize:14,fontWeight:700}},"Change view"),
    h("select",{id:"personal-layout",value:validPortalLayout(personal)?personal:"",onChange:e=>onChange(e.target.value),style:{...S.select,width:"auto",minWidth:0,maxWidth:"100%",minHeight:44,fontSize:14,border:"1px solid "+C.forest,borderRadius:7,padding:"8px 10px",background:C.white,color:C.forest}},
      h("option",{value:""},"Default: "+PORTAL_LAYOUT_OPTIONS.find(o=>o.id===resolvePortalLayout(settings,!!user.isAdmin,null)).label),...PORTAL_LAYOUT_OPTIONS.map(o=>h("option",{key:o.id,value:o.id},o.label))),
    error&&h("span",{role:"alert",style:{color:C.danger,fontSize:12}},error));
}
function LayoutAdminSettings({settings,onSave}){
  const h=__REACT__.createElement;
  const [draft,setDraft]=__REACT__.useState(()=>normalizePortalLayouts(settings));
  const [message,setMessage]=__REACT__.useState("");
  const [failed,setFailed]=__REACT__.useState(false);
  __REACT__.useEffect(()=>setDraft(normalizePortalLayouts(settings)),[settings]);
  const field=(key,label)=>h("div",{key,style:{minWidth:0}},h("label",{htmlFor:"layout-default-"+key,style:S.label},label),h("select",{id:"layout-default-"+key,style:{...S.select,minHeight:44},value:draft[key],onChange:e=>{setDraft(prev=>({...prev,[key]:e.target.value}));setMessage("");}},...PORTAL_LAYOUT_OPTIONS.map(o=>h("option",{key:o.id,value:o.id},o.label))));
  return h("form",{style:S.card,onSubmit:e=>{e.preventDefault();const result=onSave(draft);setFailed(!!result.error);setMessage(result.error||result.message);}},
    h("h2",{style:S.cardTitle},"Layout & Appearance"),
    h("p",{style:{color:C.muted,fontSize:13,lineHeight:1.5}},"Choose the default view for each role. This development preview stores preferences in this browser only; shared HOA and cross-device settings are not connected."),
    h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:12}},field("admin","Administrator default"),field("resident","Resident default")),
    h("label",{style:{display:"flex",alignItems:"center",gap:8,margin:"14px 0",minHeight:44}},h("input",{type:"checkbox",checked:draft.allowPersonal,onChange:e=>{setDraft(prev=>({...prev,allowPersonal:e.target.checked}));setMessage("");}}),"Allow individual users to choose their view"),
    h("button",{type:"submit",style:{...S.btn("primary"),minHeight:44}},"Save layout settings"),
    message&&h("p",{role:failed?"alert":"status",style:{color:failed?C.danger:C.forest,fontSize:13}},message));
}
function portalNavigationGroups(items,layout){
  if(layout==="compact")return [{label:"",items:items.filter(item=>["hub","profile","admin-votes"].includes(item.id))}];
  if(layout!=="workspace")return [{label:"",items}];
  const groups=[{label:"Community",ids:["hub","home","dashboard","profile","comments"]},{label:"Governance",ids:["documents","comparison","proposed","risks","str"]},{label:"Management",ids:["admin-votes"]}];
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
    h("div",{style:{minWidth:0,overflowWrap:"anywhere"}},h("div",{style:S.sidebarLogo},brandingSettings.portalTitle),h("div",{style:S.sidebarSub},brandingSettings.portalSubtitle),brandingSettings.platformName!=="CommunityPortal"&&h("div",{style:{fontSize:11,color:C.stone}},brandingSettings.platformName)));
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
    {id:"dashboard",title:"Community Dashboard",icon:"dash",description:"Community participation, outreach and campaign reporting.",ids:["dashboard"]},
    {id:"governance",title:"Governance & CC&Rs",icon:"doc",description:"Governing documents, comparison, risk review and voting.",ids:["home","documents","comparison","proposed","risks","str"],requiresAny:["documents","comparison","proposed","risks","str"]},
    {id:"architecture",title:"Architectural Review",icon:"home",description:"ACC guidelines, building requirements, applications and approvals.",ids:[],planned:true},
    {id:"records",title:"Records Management",icon:"database",description:"Document library and version history.",ids:["admin-docs"],planned:true,limited:"Covenant upload tools only; general repository not yet connected."},
    {id:"finance",title:"Finance & Billing",icon:"doc",description:"Invoices, dues, expenses, budgets and taxes.",ids:[],planned:true},
    {id:"operations",title:"Maintenance & Operations",icon:"warn",description:"Work orders, contractors, inspections and maintenance records.",ids:[],planned:true},
    {id:"residents",title:"Residents & Lots",icon:"user",description:"Resident profile and voting roster.",ids:isAdmin?["admin-votes"]:["profile"]},
    {id:"communications",title:"Communications",icon:"chat",description:"Community comments and feedback.",ids:["comments"]},
    {id:"administration",title:"Administration Center",icon:"lock",description:"Administrator tools, modules, branding and database configuration.",ids:["admin-votes","admin-branding","admin-modules","admin-database"]}
  ];
  return tiles.flatMap(tile => {
    if (tile.requiresAny && !tile.requiresAny.some(id=>available.has(id))) return [];
    const actions=links(tile.ids);
    if (!actions.length && !(tile.planned && isAdmin)) return [];
    return [{...tile,actions,unavailable:actions.length===0}];
  });
}
function compactModuleView({tiles,selectedId,onSelect,navigateToPage}){
  const h=__REACT__.createElement;
  const selected=tiles.find(tile=>tile.id===selectedId&&!tile.unavailable);
  const glyph=tile=>h("span",{"aria-hidden":true,style:{width:48,height:48,display:"grid",placeItems:"center",borderRadius:12,background:C.parchmentDark,color:C.forest}},h("span",{style:{display:"grid",placeItems:"center",transform:"scale(1.65)"}},h(Icon[tile.icon])));
  if(selected)return h("section",{"aria-label":selected.title+" workspace",style:{background:C.white,border:"1px solid "+C.border,borderRadius:12,padding:20,minWidth:0}},
    h("button",{type:"button",style:{...S.btn("outline"),minHeight:44,marginBottom:14},onClick:()=>onSelect(null)},"← All modules"),
    h("div",{style:{display:"flex",alignItems:"center",gap:12,marginBottom:18}},glyph(selected),h("div",{style:{minWidth:0}},h("h2",{style:{margin:0,color:C.forest,fontSize:20}},selected.title),h("p",{style:{margin:"4px 0 0",color:C.muted,fontSize:13}},selected.limited||selected.description))),
    h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,220px),1fr))",gap:10}},
      ...selected.actions.map(action=>h("button",{key:action.id,type:"button",style:{...S.btn("outline"),minHeight:48,padding:"12px 14px",width:"100%",whiteSpace:"normal",overflowWrap:"anywhere",justifyContent:"space-between",textAlign:"left"},onClick:()=>navigateToPage(action.id)},h("span",null,action.label),h("span",{"aria-hidden":true},"→")))));
  return h("div",{"aria-label":"Compact module launcher",style:{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,max(145px,30%)),1fr))",gap:14,gridAutoRows:"1fr",maxWidth:900,width:"100%",margin:"0 auto"}},
    ...tiles.map(tile=>{
      const tileStyle={background:C.white,border:"1px solid "+C.border,borderRadius:12,padding:"18px 10px",minWidth:0,minHeight:138,boxSizing:"border-box",width:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,textAlign:"center",fontFamily:"inherit",color:C.forest};
      const contents=[glyph(tile),h("span",{key:"label",style:{fontSize:15,fontWeight:700,lineHeight:1.35,overflowWrap:"anywhere"}},tile.title)];
      if(tile.unavailable)return h("article",{key:tile.id,"aria-label":tile.title+" — planned",style:{...tileStyle,background:C.parchmentDark}},...contents,h("span",{style:{fontSize:11,color:C.muted}},"Planned — not available"));
      return h("button",{key:tile.id,type:"button","aria-label":"Open "+tile.title+" module",style:{...tileStyle,cursor:"pointer"},onClick:()=>onSelect(tile.id)},...contents);
    }));
}
function CompactModuleLauncher({tiles,navigateToPage}){
  const [selectedId,setSelectedId]=__REACT__.useState(null);
  return compactModuleView({tiles,selectedId,onSelect:setSelectedId,navigateToPage});
}
function ManagementHome({brandingSettings,navItems,adminSections,isAdmin,navigateToPage,layout,totalLots,stats,sharedDataErr,layoutControl}) {
  const h=__REACT__.createElement;
  const tiles=managementHomeTiles(navItems,adminSections,isAdmin);
  const executive=layout==="executive", horizontal=layout==="horizontal", workspace=layout==="workspace", compact=layout==="compact";
  const showMetrics=executive&&navItems.some(item=>item.id==="dashboard")&&stats&&Number.isFinite(totalLots);
  const activeTiles=layout?tiles.filter(tile=>!tile.unavailable):tiles;
  const plannedTiles=layout?tiles.filter(tile=>tile.unavailable):[];
  return h("section",{"aria-labelledby":"management-home-heading",style:{display:"flex",flexDirection:"column",gap:18,minWidth:0}},
    h("header",{style:{background:horizontal?C.parchmentDark:C.white,border:"1px solid "+C.border,borderRadius:12,padding:horizontal?"30px 24px":"22px 24px",display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:14}},
      h("div",{style:{minWidth:0,flex:"1 1 240px"}},
        h("div",{style:{fontSize:13,color:C.muted,marginBottom:5}},brandingSettings.platformName),
        h("h1",{id:"management-home-heading",style:{fontFamily:"Georgia,serif",fontSize:28,lineHeight:1.2,color:C.forest,margin:"0 0 8px",overflowWrap:"anywhere"}},brandingSettings.portalTitle),
        h("p",{style:{fontSize:14,margin:0,color:C.muted}}, horizontal?"Welcome to your community.":executive?"Community overview":workspace?"Community workspace":compact?"Choose a module":"Choose a community workspace."),
        layoutControl&&h("div",{style:{marginTop:14,display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,minWidth:0}},layoutControl)),
      h("span",{style:{...S.badge(C.forest,C.parchmentDark),minHeight:24}},isAdmin?"Administrator":"Resident")),
    showMetrics&&h("div",{"aria-label":"Community overview metrics",style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,145px),1fr))",gap:10}},
      ...[["Total lots",totalLots],["Registered users",stats.registeredUsers],["Engaged users",stats.engagedUsers],["Votes recorded",stats.totalVotesCast]].map(([label,value])=>h("div",{key:label,style:{...S.card,padding:16,margin:0,borderTop:"3px solid "+C.forest}},h("div",{style:{fontSize:26,fontWeight:700,color:C.forest}},Number.isFinite(value)?value:"—"),h("div",{style:{color:C.muted,fontSize:12}},label))),
      h("p",{style:{gridColumn:"1 / -1",margin:0,fontSize:12,color:C.muted}},sharedDataErr?"Browser records only; shared sync unavailable.":"Counts from the existing portal records; shared sync status is shown above.")),
    layout&&!compact&&h("h2",{style:{fontFamily:"Georgia,serif",fontSize:19,margin:0,color:C.forest}},horizontal?"Community services":workspace?"Your workspaces":"Management & community"),
    compact?h(CompactModuleLauncher,{tiles,navigateToPage}):h("div",{"aria-label":"Community modules",style:{display:"grid",gridTemplateColumns:workspace?"repeat(auto-fit,minmax(min(100%,340px),1fr))":"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:14,alignItems:"start"}},
      ...activeTiles.map(tile=>h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{background:C.white,border:"1px solid "+C.border,borderRadius:12,padding:18,minWidth:0,display:"flex",flexDirection:"column",gap:10}},
        h("div",{style:{display:"flex",alignItems:"flex-start",gap:12}},
          h("span",{"aria-hidden":true,style:{width:38,height:38,flexShrink:0,display:"grid",placeItems:"center",borderRadius:9,background:C.parchmentDark,color:C.forest}},h(Icon[tile.icon])),
          h("div",{style:{flex:1,minWidth:0}},
            h("h2",{id:"module-"+tile.id,style:{margin:"0 0 6px",fontSize:17,fontWeight:700,color:C.forest,lineHeight:1.3}},tile.title),
            h("p",{style:{margin:0,color:C.muted,fontSize:13,lineHeight:1.55}},tile.description))),
        tile.unavailable?h("div",{style:{marginTop:"auto",paddingTop:7,borderTop:"1px solid "+C.border}},h("span",{style:S.badge(C.muted,C.parchmentDark)},"Planned — not available")):
          h("div",{style:{display:"flex",flexDirection:"column",gap:7,marginTop:"auto",paddingTop:7}},
            tile.limited&&h("p",{style:{margin:0,color:C.muted,fontSize:12,lineHeight:1.4}},tile.limited),
            h("div",{style:{display:"flex",flexWrap:"wrap",gap:7}},...tile.actions.map(action=>h("button",{key:action.id,type:"button",style:{...S.btn("outline"),fontSize:12,minHeight:44,padding:"8px 12px",maxWidth:"100%",textAlign:"left",whiteSpace:"normal",overflowWrap:"anywhere"},onClick:()=>navigateToPage(action.id)},action.label))))))),
    !compact&&plannedTiles.length>0&&h("section",{"aria-label":"Planned modules",style:{...S.card,padding:16,margin:0}},
      h("h2",{style:{fontSize:16,margin:"0 0 8px",color:C.forest}},"Planned modules"),
      h("div",{style:{display:"flex",flexWrap:"wrap",gap:8}},...plannedTiles.map(tile=>h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{border:"1px solid "+C.border,borderRadius:8,padding:"10px 14px",flex:"1 1 210px"}},h("h3",{id:"module-"+tile.id,style:{margin:0,fontSize:14,color:C.forest}},tile.title),h("p",{style:{margin:"4px 0",fontSize:12,color:C.muted}},tile.description),h("span",{style:S.badge(C.muted,C.parchmentDark)},"Planned — not available"))))),
    isAdmin&&h("aside",{style:{background:C.parchmentDark,border:"1px solid "+C.border,borderRadius:10,padding:"14px 18px",display:"flex",alignItems:"flex-start",gap:12}},
      h("span",{"aria-hidden":true,style:{color:C.forest,paddingTop:3}},h(Icon.database)),
      h("div",{style:{minWidth:0}},h("strong",{style:{color:C.forest,fontSize:14}},"Shared HOA document repository"),
       h("p",{style:{margin:"4px 0 0",fontSize:13,color:C.muted,lineHeight:1.5}},"Private storage and version catalog are under development. Existing document tools and shared-data connection status are unchanged.")))
  );
}
/* MANAGEMENT_HOME_END */
