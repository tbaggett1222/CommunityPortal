/* MANAGEMENT_HOME_START */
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
function ManagementHome({brandingSettings,navItems,adminSections,isAdmin,navigateToPage}) {
  const h=__REACT__.createElement;
  const tiles=managementHomeTiles(navItems,adminSections,isAdmin);
  return h("section",{"aria-labelledby":"management-home-heading",style:{display:"flex",flexDirection:"column",gap:18,minWidth:0}},
    h("header",{style:{background:C.white,border:"1px solid "+C.border,borderRadius:12,padding:"22px 24px",display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:14}},
      h("div",{style:{minWidth:0,flex:"1 1 240px"}},
        h("div",{style:{fontSize:13,color:C.muted,marginBottom:5}},brandingSettings.platformName),
        h("h1",{id:"management-home-heading",style:{fontFamily:"Georgia,serif",fontSize:28,lineHeight:1.2,color:C.forest,margin:"0 0 8px",overflowWrap:"anywhere"}},brandingSettings.portalTitle),
        h("p",{style:{fontSize:14,margin:0,color:C.muted}}, "Choose a community workspace.")),
      h("span",{style:{...S.badge(C.forest,C.parchmentDark),minHeight:24}},isAdmin?"Administrator":"Resident")),
    h("div",{"aria-label":"Community modules",style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,300px),1fr))",gap:14,alignItems:"stretch"}},
      ...tiles.map(tile=>h("article",{key:tile.id,"aria-labelledby":"module-"+tile.id,style:{background:C.white,border:"1px solid "+C.border,borderRadius:12,padding:18,minWidth:0,display:"flex",flexDirection:"column",gap:10}},
        h("div",{style:{display:"flex",alignItems:"flex-start",gap:12}},
          h("span",{"aria-hidden":true,style:{width:38,height:38,flexShrink:0,display:"grid",placeItems:"center",borderRadius:9,background:C.parchmentDark,color:C.forest}},h(Icon[tile.icon])),
          h("div",{style:{flex:1,minWidth:0}},
            h("h2",{id:"module-"+tile.id,style:{margin:"0 0 6px",fontSize:17,fontWeight:700,color:C.forest,lineHeight:1.3}},tile.title),
            h("p",{style:{margin:0,color:C.muted,fontSize:13,lineHeight:1.55}},tile.description))),
        tile.unavailable?h("div",{style:{marginTop:"auto",paddingTop:7,borderTop:"1px solid "+C.border}},h("span",{style:S.badge(C.muted,C.parchmentDark)},"Planned — not available")):
          h("div",{style:{display:"flex",flexDirection:"column",gap:7,marginTop:"auto",paddingTop:7}},
            tile.limited&&h("p",{style:{margin:0,color:C.muted,fontSize:12,lineHeight:1.4}},tile.limited),
            h("div",{style:{display:"flex",flexWrap:"wrap",gap:7}},...tile.actions.map(action=>h("button",{key:action.id,type:"button",style:{...S.btn("outline"),fontSize:12,minHeight:44,padding:"8px 12px",maxWidth:"100%",textAlign:"left",whiteSpace:"normal",overflowWrap:"anywhere"},onClick:()=>navigateToPage(action.id)},action.label))))))),
    isAdmin&&h("aside",{style:{background:C.parchmentDark,border:"1px solid "+C.border,borderRadius:10,padding:"14px 18px",display:"flex",alignItems:"flex-start",gap:12}},
      h("span",{"aria-hidden":true,style:{color:C.forest,paddingTop:3}},h(Icon.database)),
      h("div",{style:{minWidth:0}},h("strong",{style:{color:C.forest,fontSize:14}},"Shared HOA document repository"),
       h("p",{style:{margin:"4px 0 0",fontSize:13,color:C.muted,lineHeight:1.5}},"Private storage and version catalog are under development. Existing document tools and shared-data connection status are unchanged.")))
  );
}
/* MANAGEMENT_HOME_END */
