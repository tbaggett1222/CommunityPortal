// No network routes or secrets here. Only trusted server services may construct this module.
const catalog = require('../../config/database-providers.json')
const { createDatabaseRouter } = require('./postgres.cjs')
const tenantPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/
const modes = new Set(catalog.modes.map(row => row.id))
const providers = new Set(catalog.providers.map(row => row.id))
function validTenant(tenantId) {
  if (typeof tenantId !== 'string' || !tenantPattern.test(tenantId)) throw Error('Invalid tenant ID')
}
function validateDatabasePreference(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== 3 || Object.keys(input).some(key => !['engine','mode','provider'].includes(key)) ||
      input.engine !== 'postgres' || !modes.has(input.mode) || !providers.has(input.provider)) throw Error('Invalid database preference')
  return { engine: 'postgres', mode: input.mode, provider: input.provider }
}
function publicOptions(policy) {
  // An HOA may request only choices authorized by platform policy. No pool metadata or credentials returned.
  if (!policy || !Array.isArray(policy.modes) || !Array.isArray(policy.providers)) throw Error('Database policy unavailable')
  return { engine: 'postgres', modes: catalog.modes.filter(x => policy.modes.includes(x.id)).map(x=>({...x})),
    providers: catalog.providers.filter(x => policy.providers.includes(x.id)).map(x=>({...x})) }
}
function createDatabasePreferenceService({ authorize, loadPolicy, recordRequest }) {
  if ([authorize, loadPolicy, recordRequest].some(fn=>typeof fn!=='function')) throw Error('Missing trusted database service')
  async function options(actor, tenantId) {
    validTenant(tenantId)
    if (!await authorize({actor, tenantId, action:'database.request'})) throw Error('Not authorized')
    return publicOptions(await loadPolicy(tenantId))
  }
  return {
    getOptions: ({actor,tenantId}) => options(actor,tenantId),
    async requestPreference({actor,tenantId,preference}) {
      const allowed = await options(actor,tenantId)
      const next = validateDatabasePreference(preference)
      if (!allowed.modes.some(x=>x.id===next.mode) || !allowed.providers.some(x=>x.id===next.provider)) throw Error('Database preference not approved')
      // Persist an application-level request only. This must not provision resources, approve migrations,
      // alter an active placement, change connection strings or initiate a connection.
      await recordRequest({actor,tenantId,preference:next,status:'pending_platform_review'})
      return {preference:next,status:'pending_platform_review'}
    },
  }
}
function createProviderAwareRouter({ lookupActivePlacement, poolRegistry }) {
  if (typeof lookupActivePlacement!=='function' || !poolRegistry || typeof poolRegistry!=='object') throw Error('Missing trusted placement registry')
  // poolRegistry is platform-maintained, with pool objects supplied from server-side secret configuration.
  // It is never constructed from a request or preference store. No automatic fallback.
  const registry = Object.fromEntries(Object.entries(poolRegistry).map(([id,entry])=>[id, Object.freeze({...entry})]))
  const pools = Object.fromEntries(Object.entries(registry).map(([id,entry])=>[id,entry.pool]))
  return createDatabaseRouter({ pools, lookupTenantPlacement: async tenantId => {
    validTenant(tenantId)
    const placement = await lookupActivePlacement(tenantId)
    if (!placement || placement.tenantId!==tenantId || placement.status!=='active' || placement.engine!=='postgres' ||
        !modes.has(placement.mode) || !providers.has(placement.provider) || typeof placement.poolId!=='string' ||
        !Object.hasOwn(registry,placement.poolId)) throw Error('Active database placement unavailable')
    const registered = registry[placement.poolId]
    if (registered.provider!==placement.provider || registered.engine!=='postgres' || registered.mode!==placement.mode ||
        (placement.mode==='shared' ? registered.tenantId!=null : registered.tenantId!==tenantId)) throw Error('Database placement mismatch')
    return {mode:placement.mode,adapter:'postgres',poolId:placement.poolId}
  }})
}
module.exports = { validateDatabasePreference, createDatabasePreferenceService, createProviderAwareRouter }
