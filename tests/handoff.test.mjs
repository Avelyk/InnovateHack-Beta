import assert from 'node:assert/strict'
import test from 'node:test'
import { createHandoffAssistant } from '../gemini.mjs'
import { handoffFacts, handoffSnapshot } from '../src/handoff.mjs'
import { applyUpdate, MIN, seed, START } from '../src/model.mjs'
import { emptyOperations, recordChange, requestCheck, summarize } from '../src/operations.mjs'

const setup = () => ({ start: 1, data: seed(), ops: emptyOperations() })
function change(db, patch, at) {
  const row = summarize(db.data, db.ops, at).find((r) => r.key === 'carmen/general')
  const next = applyUpdate(row.report, patch, at)
  recordChange(db.ops, row, next, patch, at)
  db.data.carmen.general = next
}
const order = [
  { desk: 2, brief: 'Check the busy line.' },
  { desk: 1, brief: 'Monitor the earlier cutoff.' },
  { desk: 3, brief: 'The last line check is current.' },
  { desk: 4, brief: 'Check the busy line.' },
  { desk: 5, brief: 'Review the afternoon cutoff.' },
  { desk: 6, brief: 'The last line check is current.' },
]
function response(items) {
  return Response.json({
    status: 'completed',
    steps: [
      { type: 'thought', content: [{ type: 'text', text: 'ignored' }] },
      { type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ order: items }) }] },
    ],
  })
}

test('Handoff traces only the signed-in facility and excludes free text, feedback and doctor details', () => {
  const db = setup()
  const row = summarize(db.data, db.ops, START)[0]
  requestCheck(db.ops, row, START)
  const pending = handoffSnapshot(db, 'carmen', START)
  assert.equal(pending.rows[0].requestAt, START)
  change(db, { crowd: 2 }, START + MIN)
  change(db, { notes: ['private name', '', ''] }, START + 2 * MIN)
  change(db, { doctor: false }, START + 3 * MIN)
  db.ops.feedback[row.key] = { unverified: 876 }
  db.ops.log.push(
    { id: 'borja', service: 'general', action: 'Marked unavailable', at: START },
    { id: 'carmen', service: 'general', action: 'Registration cutoff personal text', at: START },
  )
  const next = handoffSnapshot(db, 'carmen', START + 4 * MIN)
  assert.notEqual(next.version, pending.version)
  assert.equal(next.rows[0].requestAt, null)
  assert.deepEqual(
    next.rows[0].events.map((e) => e.label),
    ['Verification completed', 'Available → Very busy', 'Requested verification'],
  )
  const facts = handoffFacts(next.rows, START + 4 * MIN)
  assert.equal(facts.desks[0].crowdReported, '10:11 AM')
  assert.equal(facts.desks[0].registrationEnds, '11:00 AM')
  assert.doesNotMatch(
    JSON.stringify(facts),
    /private|personal|876|doctor|carmen|general|vaccine|prenatal|dental|refill|certificate|unavailable/i,
  )
})

test('History is bounded and time-ordered. Expiry and cutoffs invalidate a handoff without a new edit', () => {
  const db = setup()
  for (let i = 0; i < 8; i++) change(db, { crowd: i % 3 }, START + i * MIN)
  db.ops.log.reverse()
  const shift = (time) => handoffSnapshot(db, 'carmen', time)
  const sample = shift(START + 8 * MIN)
  assert.deepEqual(
    sample.rows[0].events.map((e) => e.at),
    [7, 6, 5, 4, 3].map((i) => START + i * MIN),
  )
  assert.equal(sample.version, shift(START + 9 * MIN).version)
  assert.notEqual(sample.version, shift(660 * MIN).version)
  assert.equal(shift(660 * MIN).rows[0].level, 5)
  assert.equal(shift(726 * MIN).rows[2].level, 3)
  assert.notEqual(shift(725 * MIN).version, shift(726 * MIN).version)
  assert.equal(shift(1020 * MIN).rows[0].level, 6)
})

test('Gemini uses a stateless structured request and maps ranked desk numbers back to known services', async () => {
  const snapshot = handoffSnapshot(setup(), 'carmen', START)
  const calls = []
  const assistant = createHandoffAssistant('demo-secret', async (url, options) => {
    calls.push({ url, options })
    return response(order)
  })
  const result = await assistant.generate('carmen', snapshot, START)
  assert.deepEqual(
    result.order.map((r) => r.service),
    ['vaccine', 'general', 'prenatal', 'dental', 'refill', 'certificate'],
  )
  assert.equal(result.order[0].brief, order[0].brief)
  const { options, url } = calls[0]
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions')
  assert.equal(options.headers['x-goog-api-key'], 'demo-secret')
  const body = JSON.parse(options.body)
  assert.equal(body.model, 'gemini-4-hydrogen')
  assert.equal(body.response_format.mime_type, 'application/json')
  assert.equal(body.store, false)
  assert.doesNotMatch(options.body + JSON.stringify(result), /demo-secret/)
  assert.equal(await assistant.generate('carmen', snapshot, START + MIN), result)
  assert.equal((await assistant.generate('carmen', snapshot, START + 5 * MIN)).code, 429)
  assert.equal(calls.length, 1)
})

test('Missing key, quota, bad provider data and network errors fail safely with no fallback calls', async () => {
  const snapshot = handoffSnapshot(setup(), 'carmen', START)
  let calls = 0
  const noKey = createHandoffAssistant('', () => calls++)
  assert.equal(noKey.configured, false)
  assert.equal((await noKey.generate('carmen', snapshot, START)).code, 503)
  assert.equal(calls, 0)
  for (const [code, fake] of [
    [429, () => new Response('secret', { status: 429 })],
    [503, () => new Response('secret', { status: 403 })],
    [
      502,
      () => {
        throw Error('secret')
      },
    ],
    [502, () => Response.json({ status: 'incomplete' })],
    [502, () => response(order.slice(1))],
    [502, () => response([order[0], order[0], ...order.slice(2)])],
    [502, () => response([...order.slice(1), { desk: order.length + 1, brief: 'secret' }])],
    [502, () => response([...order.slice(1), { desk: 2, brief: '<script>secret</script>' }])],
  ]) {
    const assistant = createHandoffAssistant('secret', fake)
    const result = await assistant.generate('carmen', snapshot, START)
    assert.equal(result.code, code)
    assert.doesNotMatch(JSON.stringify(result), /secret/)
    assert.equal(result.order, undefined)
  }
})
