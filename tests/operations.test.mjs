import assert from 'node:assert/strict'
import test from 'node:test'
import { seed, MIN, START, applyUpdate } from '../src/model.mjs'
import {
  summarize,
  emptyOperations,
  metrics,
  feedback,
  requestCheck,
  recordChange,
  csvReport,
  turnaround,
} from '../src/operations.mjs'

function setup() {
  const data = seed()
  const ops = emptyOperations()
  const rows = (now = START) => summarize(data, ops, now)
  const carmen = () => rows().find((r) => r.key === 'carmen/general')
  function update(patch, at) {
    const row = carmen()
    const next = applyUpdate(row.report, patch, at)
    recordChange(ops, row, next, patch, at)
    data.carmen.general = next
  }
  return { ops, rows, carmen, update }
}
test('Coverage excludes unconfirmed and unavailable services and never treats missing survey data as zero satisfaction', () => {
  const { rows } = setup()
  assert.equal(rows().length, 34)
  assert.deepEqual(metrics(rows()), {
    running: 30,
    current: 29,
    coverage: 97,
    open: 0,
    match: null,
    yes: 0,
    no: 0,
    missing: 4,
  })
  assert.equal(metrics(rows(START + 120 * MIN)).coverage, 0)
  assert.equal(metrics(rows(19 * 60 * MIN)).coverage, null)
})
test('Visitor feedback cannot publish a new status and only aggregate counts appear', () => {
  const { ops, carmen, rows } = setup()
  feedback(ops, carmen(), 'yes', START)
  feedback(ops, carmen(), 'no', START)
  assert.equal(carmen().issue, 'patient')
  assert.equal(carmen().level, 0)
  assert.equal(metrics(rows()).match, 50)
  assert.throws(() => feedback(ops, carmen(), 'private text', START))
  assert.throws(() =>
    feedback(
      ops,
      rows().find((r) => r.level === 4),
      'yes',
      START,
    ),
  )
})
test('A stale offline response and an edit to a note cannot satisfy a later check', () => {
  const { ops, carmen, update } = setup()
  feedback(ops, carmen(), 'no', START + MIN)
  requestCheck(ops, carmen(), START + 2 * MIN)
  assert.throws(() => requestCheck(ops, carmen(), START + 3 * MIN))
  update({ crowd: 0 }, START)
  update({ notes: ['New note', '', ''] }, START + 4 * MIN)
  assert.ok(carmen().request)
  assert.equal(carmen().issue, 'patient')
  update({ crowd: 2 }, START + 6 * MIN)
  assert.equal(carmen().issue, 'demand')
  assert.equal(carmen().feedback.no, 1)
  assert.equal(carmen().request, undefined)
  assert.equal(turnaround(ops.requests), '4 min')
})
test('A facility closure answers a city check and removes the service from running totals', () => {
  const { ops, carmen, rows, update } = setup()
  requestCheck(ops, carmen(), START)
  update({ state: 'off' }, START + 1000)
  assert.equal(metrics(rows()).running, 29)
  assert.equal(turnaround(ops.requests), '<1 min')
  assert.equal(metrics(rows()).open, 0)
})
test('CSV includes one record per service and omits free-form notes', () => {
  const { rows, update } = setup()
  update({ notes: ['Sensitive note', '', ''] }, START)
  const csv = csvReport(rows(), '2026-12-16', START)
  assert.equal(csv.split('\r\n').length, 35)
  assert.ok(!csv.includes('Sensitive note'))
  assert.ok(csv.includes('Carmen Health Center'))
})
