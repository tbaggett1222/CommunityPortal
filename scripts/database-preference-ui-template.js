// DATABASE_PREFERENCE_UI_START
const DB_PROVIDER_CATALOG = __DATABASE_CATALOG__;
const DB_PREF_DRAFT_KEY = "communityportal_database_preference_draft_v1";
function normalizeDatabasePreferenceDraft(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).length!==3 ||
      Object.keys(raw).some(key=>!["engine","mode","provider"].includes(key)) || raw.engine!=="postgres" ||
      !DB_PROVIDER_CATALOG.modes.some(row=>row.id===raw.mode) || !DB_PROVIDER_CATALOG.providers.some(row=>row.id===raw.provider)) return null;
  return {engine:"postgres",mode:raw.mode,provider:raw.provider};
}
function DatabasePreferencePanel() {
  const h=__REACT__.createElement;
  const [draft,setDraft]=__REACT__.useState(()=>{
    try{return normalizeDatabasePreferenceDraft(JSON.parse(localStorage.getItem(DB_PREF_DRAFT_KEY)||"null"))||{engine:"postgres",mode:"shared",provider:""};}
    catch{return {engine:"postgres",mode:"shared",provider:""};}
  });
  const [message,setMessage]=__REACT__.useState("");
  const [error,setError]=__REACT__.useState("");
  const change=(key,value)=>{setDraft(previous=>({...previous,[key]:value}));setMessage("");setError("");};
  const save=()=>{
    const value=normalizeDatabasePreferenceDraft(draft);
    if(!value){setError("Select a PostgreSQL hosting provider first.");return;}
    try{localStorage.setItem(DB_PREF_DRAFT_KEY,JSON.stringify(value));setMessage("Preference saved on this device. No database connection or migration has been changed.");setError("");}
    catch{setError("Could not save the local preference.");setMessage("");}
  };
  const reset=()=>{
    try{localStorage.removeItem(DB_PREF_DRAFT_KEY);setDraft({engine:"postgres",mode:"shared",provider:""});setMessage("Local preference cleared.");setError("");}
    catch{setError("Could not clear the local preference.");setMessage("");}
  };
  return h("section",{style:S.card,"aria-label":"Database hosting preference"},
    h("div",{style:S.cardTitle},"Database hosting preference"),
    h("p",{style:{fontSize:13,color:C.muted,lineHeight:1.6}},"Plan a provider-independent PostgreSQL deployment. This is a local preference draft, not a live connection or an approved HOA request."),
    error&&h("div",{style:S.alert("danger"),role:"alert"},error),
    message&&h("div",{style:S.alert("success"),role:"status"},message),
    h("div",{style:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(220px,100%),1fr))",gap:12}},
      h("label",{style:{display:"grid",gap:6,fontSize:13}},"Hosting model",h("select",{style:{...S.select,minHeight:44,width:"100%"},value:draft.mode,onChange:e=>change("mode",e.target.value)},DB_PROVIDER_CATALOG.modes.map(row=>h("option",{key:row.id,value:row.id},row.label)))),
      h("label",{style:{display:"grid",gap:6,fontSize:13}},"Preferred PostgreSQL host",h("select",{style:{...S.select,minHeight:44,width:"100%"},value:draft.provider,onChange:e=>change("provider",e.target.value)},h("option",{value:""},"Select provider"),DB_PROVIDER_CATALOG.providers.map(row=>h("option",{key:row.id,value:row.id},row.label)))),
      h("div",{style:{fontSize:13}},h("strong",null,"Database engine"),h("p",{style:{color:C.muted,margin:"6px 0"}},"PostgreSQL · platform-controlled schema"))
    ),
    h("p",{style:{fontSize:12,color:C.muted,lineHeight:1.6}},"Platform-managed uses a shared service with tenant isolation. Dedicated uses an HOA-specific database. Bring your own database requires platform approval and secure onboarding. All actual deployments, credentials, and provider migrations must be managed on the server."),
    h("div",{style:{display:"flex",gap:8,flexWrap:"wrap"}},h("button",{type:"button",style:{...S.btn("primary"),minHeight:44},onClick:save,disabled:!draft.provider},"Save local preference"),h("button",{type:"button",style:{...S.btn("outline"),minHeight:44},onClick:reset},"Clear preference"))
  );
}
// DATABASE_PREFERENCE_UI_END
