import { facilities, services, status, labels, clock, MIN } from './model.mjs'

export const checks = {
  pending: 'Confirm today’s service',
  crowd: 'Refresh the crowd report',
  demand: 'Verify a very busy line',
  patient: 'Review a patient discrepancy',
  routine: 'Verify the current status',
}

export function emptyOperations() {
  return { feedback: {}, requests: [], log: [] }
}
export function summarize(data, ops, now) {
  const rows = []
  for (const facility of facilities) {
    for (const service of Object.keys(facility.seed)) {
      const id = facility.id
      const key = id + '/' + service
      const report = data[id][service]
      const level = status(facility, service, report, now)
      const feedback = ops.feedback[key] || { yes: 0, no: 0, unverified: 0 }
      const request = ops.requests.find((q) => q.key === key && !q.resolved)
      const issue =
        level === 6
          ? null
          : feedback.unverified
            ? 'patient'
            : level === 4
              ? 'pending'
              : level === 3
                ? 'crowd'
                : level === 2
                  ? 'demand'
                  : null
      rows.push({ facility, service, id, key, report, level, feedback, request, issue })
    }
  }
  return rows
}
export function metrics(rows) {
  const running = rows.filter((r) => r.level < 4)
  const current = running.filter((r) => r.level < 3).length
  const yes = rows.reduce((sum, r) => sum + r.feedback.yes, 0)
  const no = rows.reduce((sum, r) => sum + r.feedback.no, 0)
  return {
    running: running.length,
    current,
    yes,
    no,
    coverage: running.length ? Math.round((current / running.length) * 100) : null,
    match: yes + no ? Math.round((100 * yes) / (yes + no)) : null,
    missing: rows.filter((r) => r.level === 4 || r.level === 3).length,
    open: rows.filter((r) => r.request && !r.request.resolved).length,
  }
}
export function requestCheck(ops, row, at) {
  if (row.request || row.level === 6) throw Error('This desk has a pending request or has closed.')
  const record = {
    key: row.key,
    id: row.id,
    service: row.service,
    reason: row.issue || 'routine',
    at,
    resolved: null,
  }
  ops.requests.push(record)
  log(ops, record, 'Requested verification', at)
}
export function feedback(ops, row, answer, at) {
  if (!['yes', 'no'].includes(answer) || row.level === 6 || row.level === 4)
    throw Error('Choose a current report.')
  const values = (ops.feedback[row.key] ??= { yes: 0, no: 0, unverified: 0 })
  values[answer]++
  if (answer === 'no') {
    values.unverified++
    values.flaggedAt = at
  }
}
function log(ops, row, action, at, fromCrowd) {
  const entry = { id: row.id, service: row.service, action, at }
  if (fromCrowd != null) entry.fromCrowd = fromCrowd
  ops.log.unshift(entry)
  ops.log.length = Math.min(ops.log.length, 500)
}
export function recordChange(ops, row, next, patch, at) {
  const verified = patch.state === 'off' || (next.state === 'on' && patch.crowd != null)
  const name =
    patch.state === 'off'
      ? 'Marked unavailable'
      : patch.crowd != null
        ? labels[patch.crowd]
        : patch.state === 'on'
          ? 'Confirmed service'
          : 'doctor' in patch
            ? next.doctor
              ? 'Doctor in'
              : 'Doctor unconfirmed'
            : 'cutoff' in patch
              ? next.cutoff
                ? 'Registration cutoff ' + clock(next.cutoff)
                : 'Cleared registration cutoff'
              : 'Edited public note'
  // Keep the previous fresh band so even the first change of a shift is traceable.
  const prior = status(row.facility, row.service, row.report, at)
  log(ops, row, name, at, patch.crowd != null && prior < 3 ? prior : null)
  if (!verified) return
  const votes = ops.feedback[row.key]
  if (votes && at >= (votes.flaggedAt || 0)) votes.unverified = 0
  if (row.request && at >= row.request.at) {
    row.request.resolved = at
    log(ops, row, 'Verification completed', at)
  }
}
export function csvReport(rows, date, now) {
  const columns = [
    'Demo date',
    'Demo time',
    'Facility',
    'Ownership',
    'Service',
    'Status',
    'Confirmed at',
    'Crowd reported at',
    'Doctor confirmed',
    'Follow-up',
    'Open request',
    'Matches',
    'Mismatches',
    'Unreviewed mismatches',
    'Walk-in cutoff',
    'Cutoff reported at',
  ]
  const records = rows.map((r) => [
    date,
    clock(now),
    r.facility.name,
    r.facility.private ? 'Private' : 'Public',
    services[r.service],
    labels[r.level],
    r.report.confirmedAt ? clock(r.report.confirmedAt) : '',
    r.report.crowdAt ? clock(r.report.crowdAt) : '',
    r.level < 4 && r.report.doctor ? 'Yes' : 'Unconfirmed',
    checks[r.issue] || '',
    r.request ? clock(r.request.at) : '',
    r.feedback.yes,
    r.feedback.no,
    r.feedback.unverified,
    r.report.cutoff ? clock(r.report.cutoff) : '',
    r.report.cutoffAt ? clock(r.report.cutoffAt) : '',
  ])
  return (
    '\uFEFF' +
    [columns, ...records]
      .map((line) => line.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
  )
}
export function turnaround(requests) {
  const times = requests
    .filter((r) => r.resolved)
    .map((r) => r.resolved - r.at)
    .sort((a, b) => a - b)
  if (!times.length) return '—'
  const n = times.length
  const median = (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2
  return median < MIN ? '<1 min' : Math.round(median / MIN) + ' min'
}
