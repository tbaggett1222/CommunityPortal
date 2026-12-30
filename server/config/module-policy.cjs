// Trusted server foundation. No routes, database migration or secrets are introduced.
const MODULE_IDS = Object.freeze(['core','unity','connect','vote','insights','ai','support'])
const MODULE_ACTIONS = Object.freeze({'ai.run':'ai','unity.read':'unity','unity.write':'unity','connect.read':'connect','connect.write':'connect','vote.read':'vote','vote.cast':'vote','insights.read':'insights','support.read':'support','support.run':'support','support.live':'support'})
function validateModules(modules, entitled) {
  if (!modules || typeof modules !== 'object' || Array.isArray(modules) ||
    Object.keys(modules).some(id=>!MODULE_IDS.includes(id)) ||
    MODULE_IDS.some(id => id==='support'&&!Object.hasOwn(modules,id)?false:!Object.hasOwn(modules,id)||typeof modules[id] !== 'boolean') ||
    modules.core !== true || !Array.isArray(entitled) ||
    MODULE_IDS.some(id=>id!=='core' && modules[id] && !entitled.includes(id))) throw Error('Invalid or unentitled module settings')
  return Object.fromEntries(MODULE_IDS.map(id=>[id,modules[id]===true]))
}
function createTenantModuleService({authorize, loadEntitlements, repositoryForTenant}) {
  if ([authorize,loadEntitlements,repositoryForTenant].some(fn=>typeof fn!=='function')) throw Error('Trusted services required')
  async function context(actor,tenantId,action) {
    if (!await authorize({actor,tenantId,action})) throw Error('Not authorized')
    const entitled=await loadEntitlements(tenantId)
    if (!Array.isArray(entitled)) throw Error('Entitlements unavailable')
    const repo=await repositoryForTenant(tenantId)
    if (!repo) throw Error('Tenant module repository unavailable')
    return {entitled,repo}
  }
  return {
    async getSettings({actor,tenantId}) {
      const {repo}=await context(actor,tenantId,'modules.configure')
      return repo.getSettings()
    },
    async saveSettings({actor,tenantId,modules,expectedVersion}) {
      const {entitled,repo}=await context(actor,tenantId,'modules.configure')
      if (!Number.isSafeInteger(expectedVersion)||expectedVersion<0) throw Error('Expected version required')
      return repo.saveSettings(validateModules(modules,entitled),expectedVersion)
    },
    // Compose with createTenantAiService's authorize dependency. Pass all actual
    // resident feature actions through this wrapper; do not use UI flags as access control.
    async authorizeAction({actor,tenantId,action}) {
      if (!await authorize({actor,tenantId,action})) return false
      if (action==='support.configure') {
        try {const entitled=await loadEntitlements(tenantId);return Array.isArray(entitled)&&entitled.includes('support')}catch{return false}
      }
      if (!Object.hasOwn(MODULE_ACTIONS,action)) return true
      const module=MODULE_ACTIONS[action]
      try {
        const entitled=await loadEntitlements(tenantId)
        if (!Array.isArray(entitled)||!entitled.includes(module)) return false
        const repo=await repositoryForTenant(tenantId)
        const current=await repo.getSettings()
        return current?.settings?.[module]===true&&(action!=='support.run'||(entitled.includes('ai')&&current?.settings?.ai===true))
      } catch { return false }
    }
  }
}
module.exports={MODULE_IDS,MODULE_ACTIONS,validateModules,createTenantModuleService}
