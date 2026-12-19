import test from 'node:test'
import assert from 'node:assert/strict'
import {
  match,
  seed,
  draft,
  applyUpdate,
  status,
  facilities,
  erHospitals,
  services,
  START,
  MIN,
  closeTime,
} from '../src/model.mjs'

const f = facilities[0]
const r = seed().carmen.general
test('Crowd reports expire separately from confirmation', () => {
  // Isolate crowd expiry from the earlier sample walk-in cutoff.
  const r = applyUpdate(seed().carmen.general, { cutoff: null }, START)
  const exp = r.crowdAt + 120 * MIN
  assert.equal(status(f, 'general', r, exp - 1), 0)
  const updated = applyUpdate(r, { notes: ['Sample', '', ''] }, exp - 1)
  assert.equal(status(f, 'general', updated, exp), 3)
  assert.equal(updated.confirmedAt, r.confirmedAt)
  assert.equal(status(f, 'general', updated, closeTime(f, 'general')), 6)
})
test('Unavailable clears previous crowd, doctor and notes. Reopening needs a new report.', () => {
  const off = applyUpdate(r, { state: 'off' }, START)
  assert.equal(off.doctor, false)
  assert.equal(status(f, 'general', off, START), 5)
  const reopened = applyUpdate(off, { state: 'on' }, START + 1)
  assert.equal(status(f, 'general', reopened, START + 2), 3)
  assert.equal(reopened.revision, 2)
  assert.equal(status(f, 'general', applyUpdate(reopened, { crowd: 1 }, START + 3), START + 4), 1)
})
test('Schedule alone never confirms a service', () => {
  assert.equal(status(f, 'general', seed().kauswagan.general, START), 4)
})
test('Invalid staff updates fail', () => {
  for (const bad of [
    { state: 'open' },
    { crowd: 3 },
    { doctor: 1 },
    { revision: 5 },
    { updatedAt: 500 },
    { notes: [] },
    { notes: ['x'.repeat(141), '', ''] },
    { state: 'off', doctor: true },
    {},
  ])
    assert.throws(() => applyUpdate(r, bad, START))
})
test('Directory lists ER hospitals separately from outpatient services', () => {
  assert.deepEqual(erHospitals.map((f) => f.id).sort(), ['borja', 'nmmc'])
  assert.ok(erHospitals.every((f) => f.hospital && f.phone && f.address))
  assert.equal('er' in services, false)
  assert.equal(services.prenatal, 'Prenatal Care')
  for (const [id, desk] of Object.entries(seed())) {
    if (['carmen', 'lapasan', 'borja', 'nmmc'].includes(id)) {
      for (const service of ['general', 'prenatal', 'vaccine', 'dental', 'refill', 'certificate'])
        assert.ok(service in desk, id + '/' + service)
      assert.equal('lab' in desk, ['borja', 'nmmc'].includes(id))
    }
    for (const key of Object.keys(desk)) assert.ok(key in services)
  }
})
test('Loading an older board adds missing desks and preserves existing staff edits', () => {
  const saved = applyUpdate(seed().carmen.general, { crowd: 2, cutoff: 710 * MIN }, START)
  const data = seed({ carmen: { general: saved } })
  assert.deepEqual(data.carmen.general, saved)
  assert.deepEqual(data.carmen.refill, seed().carmen.refill)
  assert.deepEqual(data.nmmc.lab, seed().nmmc.lab)
  assert.deepEqual(seed(data), data)
})
test('Multilingual search and unknown input', () => {
  for (const [s, phrases] of Object.entries({
    general: ['check up', 'magpatingin', 'konsultasyon', 'may lagnat ang bata', 'headache'],
    vaccine: ['magpabakuna sa bata', 'child vaccination', 'immunization', 'bakuna ng sanggol'],
    prenatal: ['prenatal check-up', 'buntis', 'mabdos', 'pregnancy'],
    peds: ['doktor sa bata', 'pediatrician', 'doktor ng bata', 'peds'],
    dental: ['Dental', 'toothache', 'masakit ang ngipin', 'sakit sa ngipon'],
    refill: ['Medicine Refill', 'refill ng gamot', 'refill sa tambal'],
    lab: ['Lab Tests', 'CBC', 'pagsusuri sa lab', 'test sa lab'],
    certificate: ['Medical Certificate', 'med cert', 'Sertipikong Medikal', 'Medikal nga Sertipiko'],
  }))
    for (const q of phrases) assert.equal(match(q), s, q)
  assert.equal(match('music'), null)
})
test('Emergency examples override normal service matches', () => {
  for (const phrase of [
    'emergency',
    'ER hospitals',
    'tooth pain and bleeding',
    'urgent lab tests',
    'urgent',
    '911',
    'stroke',
    'seizure',
    'unconscious',
    'overdose',
    'nalumos',
    'aksidente',
    'bleeding',
    'nagdugo',
    'pagdurugo',
    'nalason',
    'nabulunan',
    'choking',
    'lisod ginhawa',
    'chest pain',
    'sakit ng dibdib',
    'sakit akong dughan',
    'heart attack',
    'walay panimuot',
    'walang malay',
    'di magmata',
    'hindi magising',
    'passed out',
    'severe pain',
    'grabe',
    'matindi',
    'fainting',
    'unresponsive',
    'difficulty breathing',
    'nahimatay',
  ])
    assert.equal(match('child vaccination ' + phrase), 'urgent', phrase)
})
test('Announcement drafting covers the sample languages and requires a status for unrecognized text', () => {
  assert.deepEqual(draft('wala si doc karon, balik ugma', 'general').state, 'off')
  assert.equal(draft('walang doktor ngayon', 'general').state, 'off')
  assert.equal(draft('Pediatrics very busy', 'general').crowd, 2)
  assert.equal(draft('Pediatrics very busy', 'general').service, 'peds')
  assert.equal(draft('limited vaccine supply', 'general').notes.filter(Boolean).length, 3)
  assert.equal(draft('nonsense', 'general').state, '')
})
