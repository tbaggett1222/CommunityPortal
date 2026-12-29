const builtins = require('./providers.cjs')
const providerId = /^[a-z][a-z0-9_-]{1,39}$/
function createRegistry(additional = {}) {
  const adapters = Object.assign(Object.create(null), {
    openai: builtins.openai, claude: builtins.claude, gemini: builtins.gemini, grok: builtins.grok,
  })
  for (const [id, adapter] of Object.entries(additional)) {
    if (!providerId.test(id) || Object.hasOwn(adapters, id) || typeof adapter !== 'function') throw Error('Invalid additional provider')
    adapters[id] = adapter
  }
  return Object.freeze(adapters)
}
module.exports = { createRegistry, providerId }
