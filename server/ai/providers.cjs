const { env } = process

function configured(name) {
  const prefix = { openai: 'OPENAI', claude: 'ANTHROPIC', gemini: 'GEMINI', grok: 'XAI' }[name]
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
    redirect: 'error',
    signal: AbortSignal.timeout(180000),
  })
  if (!response.ok) throw new Error('AI provider request failed (HTTP ' + response.status + ')')
  return response.json()
}

async function openai({ instructions, input, maxOutputTokens }, fetchImpl = fetch, credentials = configured('openai')) {
  const { apiKey, model } = credentials
  const data = await post('https://api.openai.com/v1/responses', {
    Authorization: 'Bearer ' + apiKey,
  }, { model, instructions, input, max_output_tokens: maxOutputTokens, store: false }, fetchImpl)
  if (data.status !== 'completed') throw new Error('OpenAI response incomplete')
  const text = (data.output || []).flatMap(item => item.content || [])
    .filter(block => block.type === 'output_text').map(block => block.text).join('')
  return { text, model: data.model || model, usage: data.usage || null }
}

async function claude({ instructions, input, maxOutputTokens }, fetchImpl = fetch, credentials = configured('claude')) {
  const { apiKey, model } = credentials
  const data = await post('https://api.anthropic.com/v1/messages', {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
  }, { model, system: instructions, messages: [{ role: 'user', content: input }], max_tokens: maxOutputTokens }, fetchImpl)
  if (data.stop_reason !== 'end_turn') throw new Error('Claude response incomplete')
  const text = (data.content || []).filter(block => block.type === 'text').map(block => block.text).join('')
  return { text, model: data.model || model, usage: data.usage || null }
}
async function gemini({ instructions, input, maxOutputTokens }, fetchImpl = fetch, credentials = configured('gemini')) {
  const { apiKey, model } = credentials
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error('Invalid Gemini model ID')
  const data = await post('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    { 'x-goog-api-key': apiKey }, {
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: 'user', parts: [{ text: input }] }],
      generationConfig: { maxOutputTokens, responseMimeType: 'application/json' },
    }, fetchImpl)
  const candidate = data.candidates?.[0]
  if (candidate?.finishReason !== 'STOP') throw new Error('Gemini response incomplete')
  const text = (candidate.content?.parts || []).filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('')
  return { text, model: data.modelVersion || model, usage: data.usageMetadata || null }
}

async function grok({ instructions, input, maxOutputTokens }, fetchImpl = fetch, credentials = configured('grok')) {
  const { apiKey, model } = credentials
  const data = await post('https://api.grok.com/v1/responses', { Authorization: 'Bearer ' + apiKey }, {
    model, input: [{ role: 'system', content: instructions }, { role: 'user', content: input }],
    max_output_tokens: maxOutputTokens, store: false,
  }, fetchImpl)
  if (data.status !== 'completed') throw new Error('Grok response incomplete')
  const text = (data.output || []).flatMap(item => item.content || [])
    .filter(block => block.type === 'output_text').map(block => block.text).join('')
  return { text, model: data.model || model, usage: data.usage || null }
}
module.exports = { openai, claude, gemini, grok, configured }
