// Operator-only CLI. Do not expose this through unauthenticated web routes.
const fs = require('node:fs/promises')
const { analyze, TASKS } = require('./orchestrator.cjs')
async function main() {
  const [inputFile, outputFile, approval] = process.argv.slice(2)
  if (!inputFile || !outputFile || approval !== '--send-to-providers') {
    throw new Error('Usage: node server/ai/run.cjs input.json output.json --send-to-providers')
  }
  // Refuse unusually large files before reading, and avoid overwriting existing reports.
  if ((await fs.stat(inputFile)).size > 2000000) throw new Error('Input file too large')
  const config = process.env.PORTAL_AI_ASSIGNMENTS ? JSON.parse(process.env.PORTAL_AI_ASSIGNMENTS) : {}
  const assignments = { ...TASKS, ...config }
  const request = JSON.parse(await fs.readFile(inputFile, 'utf8'))
  const output = await fs.open(outputFile, 'wx', 0o600)
  try {
    const result = await analyze(request, { assignments })
    await output.writeFile(JSON.stringify(result, null, 2) + '\n')
    console.log('Report written; status: ' + result.status + '. Human review required.')
    if (result.status !== 'ready_for_review') process.exitCode = 2
  } finally { await output.close() }
}
main().catch(() => {
  console.error('Analysis failed. Check input, output path, provider credentials/models and configuration. No document content logged.')
  process.exitCode = 1
})
