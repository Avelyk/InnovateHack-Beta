import { MIN, status, closeTime, needsDoctor } from './model.mjs'

export const emptyPlan = { minutes: '', desks: {} }

// A shared estimate is a what-if scenario. Explicit desk times take precedence.
export function withTrip(f, service, now, online, plan) {
  const minutes = plan.desks[f.id] ?? plan.minutes
  const check = tripCheck(f, service, now, Number(minutes), online)
  return { ...f, minutes, trip: check }
}

export function canSuggest(f) {
  return f.level < 2 && (!f.minutes || f.trip.reason === 'before')
}

export function scheduleGap(cutoff, arrival, end) {
  if (!cutoff || !Number.isFinite(arrival)) return null
  const target = Math.max(cutoff, arrival + 15 * MIN)
  return { target, change: (target - cutoff) / MIN, fits: target <= end }
}

// Only compare the traveller's own estimate with a desk report. Never infer
// road time from a map pin, or admission capacity from a short queue.
export function tripCheck(f, service, now, minutes, online) {
  const r = f.r
  const level = status(f, service, r, now)
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 360
  const arrival = valid ? Math.floor(now / MIN) * MIN + minutes * MIN : null
  const freshUntil = Math.min((r.cutoffAt ?? 0) + 120 * MIN, (r.crowdAt ?? 0) + 120 * MIN)
  const result = (reason) => ({ reason, arrival, freshUntil })
  if (!online) return result('offline')
  if (level === 6 || r.state === 'off') return result('off')
  if (r.state !== 'on' || !r.cutoff || !r.cutoffAt || r.cutoff > closeTime(f, service))
    return result('unknown')
  if (now >= r.cutoff) return result('ended')
  if (!valid) return result('input')
  if (now >= r.cutoffAt + 120 * MIN) return result('stale')
  if (arrival >= r.cutoff) return result('late')
  if (level === 3 || arrival >= freshUntil) return result('stale')
  if (needsDoctor(service) && !r.doctor) return result('doctor')
  if (level === 2 || r.notes.some(Boolean)) return result('limits')
  if (r.cutoff - arrival < 15 * MIN) return result('tight')
  return result('before')
}
