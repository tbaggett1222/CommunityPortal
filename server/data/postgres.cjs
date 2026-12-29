// A portable PostgreSQL repository. Inject a node-postgres compatible pool from trusted
// deployment configuration; connection strings stay outside application/tenant settings.
const crypto = require('node:crypto')
const tenantPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/
function createPostgresRepository(pool, tenantId) {
  if (!pool || typeof pool.connect !== 'function' || typeof tenantId !== 'string' || !tenantPattern.test(tenantId)) throw Error('Invalid database scope')
  async function transaction(work) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query("SELECT set_config('portal.tenant_id', $1, true)", [tenantId])
      const result = await work(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      try { await client.query('ROLLBACK') } catch {}
      throw error
    } finally { client.release() }
  }
  return {
    getSettings: () => transaction(async c => {
      const result = await c.query('SELECT version, settings FROM communityportal_ai_settings WHERE tenant_id = $1', [tenantId])
      return result.rows[0] || null
    }),
    saveSettings: (settings, expectedVersion) => transaction(async c => {
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) throw Error('Expected version required')
      const data = JSON.stringify(settings)
      const result = expectedVersion === 0
        ? await c.query('INSERT INTO communityportal_ai_settings (tenant_id, version, settings) VALUES ($1, 1, $2::jsonb) ON CONFLICT DO NOTHING RETURNING version, settings', [tenantId, data])
        : await c.query('UPDATE communityportal_ai_settings SET version = version + 1, settings = $2::jsonb WHERE tenant_id = $1 AND version = $3 RETURNING version, settings', [tenantId, data, expectedVersion])
      if (!result.rows[0]) throw Error('Settings version conflict')
      return result.rows[0]
    }),
    appendReport: report => transaction(async c => {
      const id = crypto.randomUUID()
      await c.query('INSERT INTO communityportal_ai_reports (tenant_id, report_id, report) VALUES ($1, $2, $3::jsonb)', [tenantId, id, JSON.stringify(report)])
      return id
    }),
    getLatestPublishedReview: () => transaction(async c => {
      const result = await c.query("SELECT report FROM communityportal_ai_reports WHERE tenant_id = $1 AND report->>'kind' = 'covenant_review_published' ORDER BY created_at DESC, report_id DESC LIMIT 1", [tenantId])
      return result.rows[0]?.report || null
    }),
    getReport: id => transaction(async c => {
      const result = await c.query('SELECT report FROM communityportal_ai_reports WHERE tenant_id = $1 AND report_id = $2', [tenantId, id])
      return result.rows[0]?.report || null
    }),
  }
}
function createDatabaseRouter({ lookupTenantPlacement, pools, adapterFactories = { postgres: createPostgresRepository } }) {
  return async tenantId => {
    if (typeof tenantId !== 'string' || !tenantPattern.test(tenantId)) throw Error('Invalid tenant ID')
    // Placement lookup and pool registry are platform-controlled, never client-provided.
    const placement = await lookupTenantPlacement(tenantId)
    if (!placement || !['shared','dedicated','byodb'].includes(placement.mode) ||
        !Object.hasOwn(adapterFactories, placement.adapter) || !Object.hasOwn(pools, placement.poolId)) throw Error('Database placement unavailable')
    return adapterFactories[placement.adapter](pools[placement.poolId], tenantId)
  }
}
module.exports = { createPostgresRepository, createDatabaseRouter }
