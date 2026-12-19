import { createHash } from 'node:crypto'
import { clock, closeTime, facilities, labels, MIN, status } from './model.mjs'

const bands = labels.slice(0, 3)
const actions = new Set([
  'Confirmed service',
  'Marked unavailable',
  'Requested verification',
  'Verification completed',
  'Cleared registration cutoff',
])

// Only known operational events may appear in the history or leave the server.
function eventLabel({ action, fromCrowd }) {
  if (bands.includes(action)) {
    const prior = Number.isInteger(fromCrowd) ? bands[fromCrowd] : null
    if (prior === action) return action + ' reconfirmed'
    return prior ? prior + ' → ' + action : action
  }
  if (actions.has(action)) return action
  if (/^Registration cutoff (?:[1-9]|1[0-2]):[0-5]\d [AP]M$/.test(action)) return action
}

export function handoffSnapshot(db, id, now) {
  const facility = facilities.find((f) => f.id === id)
  const rows = Object.keys(facility.seed).map((service) => {
    const report = db.data[id][service]
    const level = status(facility, service, report, now)
    const closesAt = closeTime(facility, service)
    const request = db.ops.requests.find((r) => r.key === id + '/' + service && !r.resolved)
    const events = db.ops.log
      .filter((e) => e.id === id && e.service === service)
      .map((e) => ({ at: e.at, label: eventLabel(e) }))
      .filter((e) => e.label && Number.isFinite(e.at))
      .sort((a, b) => b.at - a.at)
      .slice(0, 5)

    return {
      service,
      level,
      closesAt,
      cutoff: report.cutoff ?? null,
      crowdAt: level < 3 ? report.crowdAt : null,
      expiresAt:
        level < 3
          ? Math.min(report.crowdAt + 120 * MIN, report.cutoff ?? closesAt, closesAt)
          : null,
      requestAt: request?.at ?? null,
      events,
    }
  })
  const version = createHash('sha256')
    .update(JSON.stringify([db.start, id, rows]))
    .digest('hex')
  return { version, rows }
}

// Use desk numbers inside Gemini. Service names and all identifying details stay local.
export function handoffFacts(rows, now) {
  return {
    asOf: clock(now),
    desks: rows.map((row, index) => ({
      desk: index + 1,
      status: labels[row.level],
      serviceEnds: clock(row.closesAt),
      registrationEnds: row.cutoff ? clock(row.cutoff) : null,
      crowdReported: row.crowdAt ? clock(row.crowdAt) : null,
      crowdValidUntil: row.expiresAt ? clock(row.expiresAt) : null,
      openCityCheckSince: row.requestAt ? clock(row.requestAt) : null,
      recentEventsNewestFirst: row.events.map((e) => [clock(e.at), e.label]),
    })),
  }
}
