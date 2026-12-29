const test = require('node:test')
const assert = require('node:assert/strict')
const { analyze, validateInput, parseResults } = require('./orchestrator.cjs')
const providers = require('./providers.cjs')
const request = { task: 'comparison', sources: [
  { id: 'a', document: 'Example A', section: '1', page: 1, text: 'Fences must be wooden.' },
  { id: 'b', document: 'Example B', section: '2', page: 3, text: 'Fences may be metal.' },
] }
const response = { text: JSON.stringify({ findings: [{ topic: 'Fences', kind: 'conflict',
  analysis: 'Different materials permitted.', evidence: [{ sourceId: 'a', quote: 'Fences must be wooden.' },
    { sourceId: 'b', quote: 'Fences may be metal.' }] }] }), model: 'mock', usage: { input_tokens: 10 } }
test('independent calls and source mapping', async () => {
  const calls = []
  const mock = async input => { calls.push(input); return response }
  const report = await analyze(request, { adapters: { openai: mock, claude: mock } })
  assert.equal(calls.length, 2)
  assert.equal(calls[0].input, calls[1].input)
  assert.equal(report.status, 'ready_for_review')
  assert.equal(report.reviewQueue[0].coverage, 'all_assigned_providers')
  assert.equal(report.reports[0].findings[0].evidence[1].page, 3)
  assert.equal(report.requiresHumanReview, true)
})
test('reject invalid quote and unknown citation', () => {
  for (const evidence of [{ sourceId: 'a', quote: 'invented' }, { sourceId: 'z', quote: 'anything' }]) {
    const text = JSON.stringify({ findings: [{ topic: 'x', kind: 'conflict', analysis: 'x', evidence: [evidence] }] })
    assert.throws(() => parseResults(text, request.sources), /Unverified/)
  }
})
test('provider failure remains incomplete and does not leak raw error', async () => {
  const result = await analyze(request, { adapters: { claude: async () => { throw Error('private details') }, openai: async () => response } })
  assert.equal(result.status, 'incomplete')
  assert.equal(result.reviewQueue[0].coverage, 'partial')
  assert.ok(!JSON.stringify(result).includes('private details'))
})
test('invalid configuration and duplicate source rejected before calls', async () => {
  let calls = 0
  const adapters = { claude: async () => { calls++ } }
  await assert.rejects(analyze(request, { adapters }), /assignment/)
  assert.throws(() => validateInput({ ...request, sources: [request.sources[0], request.sources[0]] }))
  assert.equal(calls, 0)
})
test('malformed provider output is incomplete', async () => {
  const bad = async () => ({ text: 'not json', model: 'mock' })
  const result = await analyze(request, { adapters: { claude: bad, openai: bad } })
  assert.equal(result.status, 'incomplete')
  assert.equal(result.reviewQueue.length, 0)
})
test('provider adapters construct bounded requests without live network', async () => {
  const old = {}
  for (const key of ['OPENAI_API_KEY','OPENAI_MODEL','ANTHROPIC_API_KEY','ANTHROPIC_MODEL']) {
    old[key] = process.env[key]; process.env[key] = 'test-only'
  }
  try {
    const args = { instructions: 'system', input: 'input', maxOutputTokens: 256 }
    const a = await providers.openai(args, async (url, options) => {
      assert.equal(url, 'https://api.openai.com/v1/responses')
      const body = JSON.parse(options.body)
      assert.equal(body.store, false)
      assert.equal(body.max_output_tokens, 256)
      return { ok: true, json: async () => ({ status: 'completed', output: [{ content: [{ type: 'output_text', text: '{}' }] }] }) }
    })
    assert.equal(a.text, '{}')
    const b = await providers.claude(args, async (url, options) => {
      assert.equal(url, 'https://api.anthropic.com/v1/messages')
      assert.equal(JSON.parse(options.body).max_tokens, 256)
      return { ok: true, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{}' }] }) }
    })
    assert.equal(b.text, '{}')
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value
    }
  }
})
