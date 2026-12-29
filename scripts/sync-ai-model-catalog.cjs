// Regenerate both current portal entry points from the operator-maintained catalog.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const catalog = require('../config/ai-model-catalog.json')
const providers = ['openai','claude','gemini','grok']
if (Object.keys(catalog).length !== providers.length) throw Error('Invalid catalog providers')
for (const provider of providers) {
  const rows = catalog[provider]
  if (!Array.isArray(rows) || !rows.length || new Set(rows.map(r=>r.id)).size !== rows.length ||
      rows.some(r=>!r || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(r.id) ||
      /^(sk-|AIza|xai-|Bearer)/i.test(r.id) || typeof r.label!=='string' || !r.label.trim() ||
      typeof r.use!=='string' || !r.use.trim())) throw Error('Invalid catalog model')
}
const block = '/* AI_MODEL_CATALOG_START */\nconst AI_MODEL_CATALOG = Object.freeze('+JSON.stringify(catalog,null,2)+');\n/* AI_MODEL_CATALOG_END */'
for (const file of ['app.js','src/App.tsx']) {
  const p=path.join(root,file), original=fs.readFileSync(p,'utf8')
  const next=original.replace(/\/\* AI_MODEL_CATALOG_START \*\/[\s\S]*?\/\* AI_MODEL_CATALOG_END \*\//,block)
  if (!original.includes('/* AI_MODEL_CATALOG_START */')) throw Error('Catalog marker missing: '+file)
  if (process.argv.includes('--check')) {
    if (next!==original) throw Error('Catalog out of sync: '+file)
  } else fs.writeFileSync(p,next)
}
