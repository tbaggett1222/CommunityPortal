const { env } = process

function configured(name) {
  const prefix = { openai: 'OPENAI', claude: 'ANTHROPIC' }[name]
  if (!prefix) throw new Error('Unsupported AI provider')
  const apiKey = env[prefix + '_API_KEY']
  const model = env[prefix + '_MODEL']
  if (!apiKey || !model) throw new Error(prefix + ' API key and model must be configured on the server')
  return { apiKey, model }
}

async function post(url, headers, body, fetchImpl) {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  })
  if (!response.ok) throw new Error('AI provider request failed (HTTP ' + response.status + ')')
  return response.json()
}

async function openai({ instructions, input, maxOutputTokens }, fetchImpl = fetch) {
  const { apiKey, model } = configured('openai')
  const data = await post('https://api.openai.com/v1/responses', {
    Authorization: 'Bearer ' + apiKey,
  }, { model, instructions, input, max_output_tokens: maxOutputTokens, store: false }, fetchImpl)
  if (data.status !== 'completed') throw new Error('OpenAI response incomplete')
  const text = (data.output || []).flatMap(item => item.content || [])
    .filter(block => block.type === 'output_text').map(block => block.text).join('')
  return { text, model: data.model || model, usage: data.usage || null }
}

async function claude({ instructions, input, maxOutputTokens }, fetchImpl = fetch) {
  const { apiKey, model } = configured('claude')
  const data = await post('https://api.anthropic.com/v1/messages', {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
  }, { model, system: instructions, messages: [{ role: 'user', content: input }], max_tokens: maxOutputTokens }, fetchImpl)
  if (data.stop_reason !== 'end_turn') throw new Error('Claude response incomplete')
  const text = (data.content || []).filter(block => block.type === 'text').map(block => block.text).join('')
  return { text, model: data.model || model, usage: data.usage || null }
}
module.exports = { openai, claude, configured }
