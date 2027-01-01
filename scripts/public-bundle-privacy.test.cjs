const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{test}=require('node:test')
const root=path.resolve(__dirname,'..')
const forbidden=[
 ['legacy comment identity list',/\bLEGACY_SAMPLE_COMMENT_KEYS\b/],
 ['community-specific lot remapping',/\bRETIRED_LOT_NUMBER_REPLACEMENTS\b/],
 ['compound lot identity',/["'](?:lot\s*)?\d+[a-z]*\|[^"'\n|]+\|[^"'\n|]+["']/i],
 ['email address',/\b[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
 ['phone number',/\b(?:\+1[- .]?)?(?:\(?[2-9]\d{2}\)?[- .])[2-9]\d{2}[- .]\d{4}\b/],
 ['database connection URI',/postgres(?:ql)?:\/\/[^\s"']+/i],
 ['likely credential token',/\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,})\b/],
 ['embedded attachment',/data:[^;\s]+;base64,[A-Za-z0-9+/=]{100,}/],
 ['street address pattern',/\b\d{1,5}\s+(?:[A-Za-z]+\s+){1,4}(?:Road|Drive|Lane|Court|Street|Trail|Way|Avenue)\b/]
]
for(const file of ['app.js','src/App.tsx','index.html']){
 test(file+' has no known private seed or obvious credential literals',()=>{
  const raw=fs.readFileSync(path.join(root,file),'utf8')
  // Report category only. Never include the matching value or source snippet in logs.
  for(const [label,pattern] of forbidden)assert.equal(pattern.test(raw),false,'Review private-data category: '+label)
 })
}
for(const file of ['app.js','src/App.tsx']){
 test(file+' identifies browser-only auth as development preview and keeps comment records',()=>{
  const raw=fs.readFileSync(path.join(root,file),'utf8')
  assert.ok(raw.includes('This browser-only sign-in does not verify your identity'))
  assert.ok(raw.includes('Development preview — synthetic data only.'))
  assert.ok(raw.includes('normalizeCommentCollectionLots(safeSavedComments).value'))
  assert.ok(raw.includes('return `Lot ${token}`;'))
  assert.ok(raw.includes('return `Lot ${lotNumber}`;'))
 })
}
