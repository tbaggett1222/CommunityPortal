const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
for(const [label,file,start,end] of [
  ['standalone','app.js','  var BRANDING_SETTINGS_KEY','  var resolveHomeHeroSummary'],
  ['React source','src/App.tsx','let BRANDING_SETTINGS_KEY','let resolveHomeHeroSummary']
]){
  const text=fs.readFileSync(path.join(root,file),'utf8');
  const a=text.indexOf(start), z=text.indexOf(end,a);
  assert.ok(a>=0 && z>a,'branding definition anchors');
  if(label==='standalone') new vm.Script(text);
  const api=vm.runInNewContext(text.slice(a,z)+';({normalizeBrandingSettings,sanitizePortalLogoUrl,canEditBranding})',{
    URL,isAdminUserAllowed:(name,entries)=>entries.includes(name),normalizeNameKey:name=>name.toLowerCase(),DEFAULT_ADMIN_GRADE:'full_admin'
  });
  test(label+' preserves defaults and settings without unknown keys',()=>{
    const d=api.normalizeBrandingSettings({});
    assert.equal(d.platformName,'CommunityPortal');assert.equal(d.portalTitle,'Community HOA');
    const c=api.normalizeBrandingSettings({portalTitle:' Pilot ',platformName:'Example',footerText:'Footer',documentsLabel:'Library',tenant_id:'ignored',themeId:'constructor'});
    assert.equal(c.portalTitle,'Pilot');assert.equal(c.platformName,'Example');assert.equal(c.documentsLabel,'Library');assert.equal(c.footerText,'Footer');assert.equal(c.themeId,'forest');assert.ok(!('tenant_id' in c));
    assert.equal(api.normalizeBrandingSettings({platformName:'x'.repeat(500)}).platformName.length,80);
  });
  test(label+' logo validation',()=>{
    for(const x of ['https://example.com/logo.png','/logo.png','data:image/png;base64,YQ==']) assert.equal(api.sanitizePortalLogoUrl(x),x);
    for(const x of ['javascript:alert(1)','//evil.example/logo.png','http://example.com/logo.png','data:image/svg+xml;base64,YQ==','https://user:pass@example.com/x','/\\evil.example/logo.png','https://example.com/x '+ 'x','data:image/png;base64,'+'a'.repeat(350001)])assert.equal(api.sanitizePortalLogoUrl(x),'');
  });
  test(label+' branding edit gate',()=>{
    const admin={isAdmin:true,name:'Admin'};
    assert.equal(api.canEditBranding(admin,{},['Admin']),true);
    for(const grade of ['read_only_admin','operations_admin','unknown']) assert.equal(api.canEditBranding(admin,{admin:{grade}},['Admin']),false);
    assert.equal(api.canEditBranding(admin,{},[]),false);
    assert.equal(api.canEditBranding({isAdmin:false,name:'Admin'},{},['Admin']),false);
  });
}
