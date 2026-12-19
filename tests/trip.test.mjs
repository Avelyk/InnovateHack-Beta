import assert from 'node:assert/strict'
import test from 'node:test'
import { tripCheck, scheduleGap, emptyPlan, withTrip, canSuggest } from '../src/trip.mjs'
import { seed, facilities, services, MIN, START, applyUpdate, status } from '../src/model.mjs'
const r = seed().carmen.general
const f = facilities[0]
test('Finder estimates use the selected service and individual desk edits', () => {
  const plan = { minutes: '75', desks: { carmen: '20' } }
  const carmen = { ...f, r, level: 0 }
  const borja = { ...facilities[1], r: seed().borja.general, level: 0 }
  assert.equal(withTrip(carmen, 'general', START, true, emptyPlan).trip.arrival, null)
  assert.equal(withTrip(carmen, 'general', START, true, plan).trip.arrival, START + 20 * MIN)
  assert.equal(withTrip(borja, 'general', START, true, plan).trip.arrival, START + 75 * MIN)
  const shared = { minutes: '75', desks: {} }
  assert.equal(canSuggest(withTrip(carmen, 'general', START, true, shared)), false)
  assert.equal(canSuggest(withTrip(borja, 'general', START, true, shared)), true)
  assert.equal(canSuggest(withTrip(borja, 'general', START, false, shared)), false)
  const vaccine = { ...carmen, r: seed().carmen.vaccine, level: 1 }
  assert.equal(withTrip(vaccine, 'vaccine', START, true, shared).trip.reason, 'before')
})
test('All demo services have at least one usable trip and none reserve a place when offline', () => {
  const data = seed()
  for (const s of Object.keys(services)) {
    const desks = facilities
      .filter((row) => s in row.seed)
      .map((row) => ({ ...row, r: data[row.id][s] }))
    assert.ok(desks.some((row) => tripCheck(row, s, START, 20, true).reason === 'before'))
    assert.ok(desks.every((row) => tripCheck(row, s, START, 20, false).reason === 'offline'))
  }
})
const run = (minutes, report = r, online = true, now = START) =>
  tripCheck({ ...f, r: report }, 'general', now, minutes, online).reason
test('An open desk can be out of reach. Exact cutoff is too late.', () => {
  assert.equal(run(75), 'late')
  assert.equal(run(50), 'late')
  assert.equal(run(36), 'tight')
  assert.equal(run(35), 'before')
  assert.equal(run(20), 'before')
  assert.equal(run(20, r, true, r.cutoff), 'ended')
  assert.equal(status(f, 'general', r, r.cutoff), 5)
  assert.equal(
    tripCheck({ ...facilities[1], r: seed().borja.general }, 'general', START, 90, true).reason,
    'before',
  )
})
test('Uncertain reports and invalid trip times never give a positive result', () => {
  for (const n of [0, -1, 361, 1.1, NaN]) assert.equal(run(n), 'input')
  assert.equal(run(20, r, false), 'offline')
  assert.equal(run(20, { ...r, cutoff: null }), 'unknown')
  assert.equal(run(20, { ...r, doctor: false }), 'doctor')
  assert.equal(run(20, { ...r, crowd: 2 }), 'limits')
  assert.equal(run(20, { ...r, notes: ['', '', 'check'] }), 'limits')
  assert.equal(run(20, { ...r, crowdAt: START - 100 * MIN }), 'stale')
  assert.equal(run(20, { ...r, cutoffAt: START - 100 * MIN }), 'stale')
  assert.equal(run(20, applyUpdate(r, { state: 'off' }, START)), 'off')
})
test('Changing registration never renews the crowd or survives a closure', () => {
  for (const cutoff of [-1, START, START + 0.1, 1200 * MIN, '11:20'])
    assert.throws(() => applyUpdate(r, { cutoff }, START))
  const extended = applyUpdate(r, { cutoff: 700 * MIN }, START)
  assert.equal(extended.crowdAt, r.crowdAt)
  assert.equal(run(75, extended), 'before')
  assert.equal(applyUpdate(extended, { crowd: 0 }, START + MIN).cutoffAt, START)
  const off = applyUpdate(extended, { state: 'off' }, START)
  assert.equal(applyUpdate(off, { state: 'on' }, START).cutoff, null)
})
test('First-ride planning uses a 15-minute margin and respects service end', () => {
  assert.deepEqual(scheduleGap(660 * MIN, 685 * MIN, 1020 * MIN), {
    target: 700 * MIN,
    change: 40,
    fits: true,
  })
  assert.equal(scheduleGap(660 * MIN, 645 * MIN, 1020 * MIN).change, 0)
  assert.equal(scheduleGap(660 * MIN, 1010 * MIN, 1020 * MIN).fits, false)
  assert.equal(scheduleGap(null, 645 * MIN, 1020 * MIN), null)
})
