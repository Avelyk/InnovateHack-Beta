import React, { useState } from 'react'
import {
  Activity,
  Monitor,
  BellRing,
  Building2,
  CheckCheck,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  History,
  Hospital,
  Landmark,
  LockKeyhole,
  LogOut,
  MessageSquareHeart,
  RefreshCw,
  RotateCcw,
  Send,
  TriangleAlert,
} from 'lucide-react'
import { facilities, services, clock, labels, MIN, closeTime } from './model.mjs'
import { scheduleGap } from './trip.mjs'
import { Badge, Modal, age, icons, Call } from './ui'
import { request, isLocal } from './useBoard'
import { summarize, metrics, checks, csvReport, turnaround } from './operations.mjs'

export function CityLogin({ close, done }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    try {
      await request('city/login', { pin })
      await done()
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <Modal title="City Health Office" close={close}>
      <form className="stack" onSubmit={submit}>
        <div className="cityIntro">
          <Landmark />
          <div>
            <b>Cagayan de Oro</b>
            <p>Monitor coverage, request desk updates and review feedback across six facilities.</p>
          </div>
        </div>
        <label>
          {isLocal() ? 'City demo PIN' : 'Demo access code'}
          <input
            type="password"
            required
            autoComplete="off"
            inputMode={isLocal() ? 'numeric' : 'text'}
            maxLength={isLocal() ? 4 : 128}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={isLocal() ? 'Enter 4 digits' : 'Enter team access code'}
          />
        </label>
        <div className="notice">
          {isLocal() ? <>Use <b>7310</b> for the local demo. All service reports are simulated.</> : 'Use the city demo access code from your team. All service reports are simulated.'}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary">
          <LockKeyhole />
          Open dashboard
        </button>
      </form>
    </Modal>
  )
}
function Metric({ icon: Icon, title, value, detail, tone }) {
  return (
    <div className={'metric ' + tone}>
      <div className="line">
        <span>
          <Icon />
        </span>
        {title}
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  )
}
function exportCsv(rows, date, now) {
  const url = URL.createObjectURL(
    new Blob([csvReport(rows, date, now)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'MediQueue-demo-' + date + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const keys = Object.keys(services)
const reasonOrder = ['patient', 'pending', 'crowd', 'demand']
const rowName = (r) => facilities.find((f) => f.id === r.id).name
function AccessReview({ rows, online, now, chooseRow }) {
  const [key, pick] = useState('carmen/general')
  const [time, change] = useState('11:25')
  const row = rows.find((r) => r.key === key)
  const { facility, service, report } = row
  const [hour, minute] = time.split(':').map(Number)
  const gap = scheduleGap(report.cutoff, (hour * 60 + minute) * MIN, closeTime(facility, service))
  const current =
    online &&
    report.state === 'on' &&
    report.cutoffAt &&
    now < report.cutoffAt + 120 * MIN &&
    row.level !== 6
  return (
    <section className="panel accessReview">
      <div>
        <h2>Walk-in Cutoff Check</h2>
        <p>
          Compare a sample arrival at the desk with the walk-in cutoff. This planning exercise does not
          change clinic hours or measure demand.
        </p>
      </div>
      <div className="accessFields">
        <label>
          Facility and service
          <select value={key} onChange={(e) => pick(e.target.value)}>
            {rows.map((r) => (
              <option key={r.key} value={r.key}>
                {r.facility.name} · {services[r.service]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Earliest arrival
          <input type="time" value={time} onChange={(e) => change(e.target.value)} />
        </label>
      </div>
      <div className="cutoffRow">
        <div role="status">
          {!time ? (
            'Enter a sample arrival.'
          ) : !current || !gap ? (
            'No current cutoff for this comparison. Check with the desk.'
          ) : (
            <>
              Register before {clock(report.cutoff)}.{' '}
              {gap.change === 0
                ? 'At least 15 minutes to spare.'
                : gap.fits
                  ? 'A ' +
                    gap.change +
                    ' min extension to ' +
                    clock(gap.target) +
                    ' would leave a 15 min margin. Check staffing first.'
                  : 'A 15 min margin would exceed service hours. Review the ride or another session.'}
            </>
          )}
        </div>
        <button className="link" onClick={() => chooseRow(key)}>
          Review desk <ChevronRight />
        </button>
      </div>
    </section>
  )
}
export default function City({ board, back, notify }) {
  const { snap, now, refresh, online, pending } = board
  const { ops, data, date, start } = snap
  const rows = summarize(data, ops, now)
  const stats = metrics(rows)
  const [selected, setSelected] = useState('')
  const [tab, choose] = useState('attention')
  const [error, fail] = useState('')
  const [waiting, wait] = useState(false)
  const [focus, filter] = useState('all')
  const active = rows.find((r) => r.key === selected)
  const followup = rows
    .filter((r) => r.issue && !r.request)
    .sort((a, b) => reasonOrder.indexOf(a.issue) - reasonOrder.indexOf(b.issue))
  const sent = rows.filter((r) => r.request)
  const completed = ops.requests.filter((r) => r.resolved).reverse()
  const items = tab === 'attention' ? followup : tab === 'sent' ? sent : completed
  const chooseRow = (key) => {
    fail('')
    setSelected(key)
  }
  const close = () => chooseRow('')
  async function act(action) {
    wait(true)
    fail('')
    try {
      await request(
        'city/' + action,
        active
          ? { start, id: active.id, service: active.service, revision: active.report.revision }
          : { start },
      )
      await refresh()
      if (action === 'logout') return back()
      close()
      choose(action === 'request' ? 'sent' : 'attention')
      if (action === 'reset') filter('all')
      notify(action === 'request' ? 'Verification requested on the facility board' : 'Demo day restored')
    } catch (e) {
      fail(e.message)
      if (!selected) notify(e.message)
      await refresh()
    } finally {
      wait(false)
    }
  }
  const displayKeys = focus === 'all' ? keys : [focus]
  return (
    <main className="wrap city">
      <div className="cityTitle space">
        <div>
          <div className="eyebrow line">
            <Landmark size={17} />
            City Health Office<span>/</span>Cagayan de Oro
          </div>
          <h1>Service coverage</h1>
          <p>
            Demo day · {date} at {clock(now)} ·{' '}
            {online ? 'Connected to local boards' : 'Last known reports'}
          </p>
        </div>
        <div className="line">
          <button className="btn" onClick={() => act('logout')}>
            <LogOut />
            Sign out
          </button>
          <a className="btn" target="_blank" rel="noreferrer" href="/?display">
            <Monitor />
            Public display
          </a>
          <button className="btn primary" onClick={() => exportCsv(rows, date, now)}>
            <Download />
            Export CSV
          </button>
        </div>
      </div>
      <div className="metrics">
        <Metric
          icon={Activity}
          title="Confirmed services"
          value={stats.running + ' / ' + rows.length}
          tone="blue"
          detail={'Across ' + facilities.length + ' facilities'}
        />
        <Metric
          icon={RefreshCw}
          title="Current crowd reports"
          value={stats.coverage === null ? '—' : stats.coverage + '%'}
          tone="green"
          detail={stats.current + ' of ' + stats.running + ' running services'}
        />
        <Metric
          icon={BellRing}
          title="Awaiting a reply"
          value={stats.open}
          tone="orange"
          detail={
            !completed.length
              ? 'No requests resolved yet'
              : completed.length + ' resolved · ' + turnaround(completed) + ' median response'
          }
        />
        <Metric
          icon={MessageSquareHeart}
          title="Visit reports matched"
          value={stats.match === null ? '—' : stats.match + '%'}
          tone="purple"
          detail={
            stats.yes + stats.no
              ? stats.yes + ' of ' + (stats.yes + stats.no) + ' responses'
              : 'No visitor feedback yet'
          }
        />
      </div>
      <AccessReview rows={rows} online={online} now={now} chooseRow={chooseRow} />
      <div className="cityColumns">
        <section className="panel matrix">
          <div className="panelHead space">
            <div>
              <h2>Facility status</h2>
              <p>Select a report to check the details or request an update.</p>
            </div>
            <select
              aria-label="Filter facility matrix by service"
              value={focus}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="all">All services</option>
              {keys.map((s) => (
                <option key={s} value={s}>
                  {services[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Facility</th>
                  {displayKeys.map((s) => (
                    <th key={s} title={services[s]}>
                      {
                        {
                          general: 'General',
                          vaccine: 'Vaccination',
                          prenatal: 'Prenatal',
                          peds: 'Pediatrics',
                          dental: 'Dental',
                          refill: 'Refill',
                          lab: 'Lab Tests',
                          certificate: 'Certificate',
                        }[s]
                      }
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {facilities
                  .filter((f) => focus === 'all' || focus in f.seed)
                  .map((f) => (
                    <tr key={f.id}>
                      <th scope="row">
                        <div className="line">
                          <span className={'placeMark ' + (f.hospital ? 'hospital' : '')}>
                            {f.hospital ? <Hospital /> : <Building2 />}
                          </span>
                          <div>
                            {f.name}
                            <small>
                              {f.area} · {f.private ? 'Private' : 'Public'}
                            </small>
                          </div>
                        </div>
                      </th>
                      {displayKeys.map((s) => {
                        const row = rows.find((r) => r.id === f.id && r.service === s)
                        return (
                          <td key={s}>
                            {row ? (
                              <button
                                className={'cell b' + row.level}
                                onClick={() => chooseRow(row.key)}
                                aria-label={f.name + ' ' + services[s] + ' ' + labels[row.level]}
                              >
                                {row.request ? (
                                  <Clock3 />
                                ) : row.feedback.unverified > 0 ? (
                                  <TriangleAlert />
                                ) : (
                                  <i />
                                )}
                                {
                                  [
                                    'Available',
                                    'Busy',
                                    'Very busy',
                                    'No crowd data',
                                    'Unconfirmed',
                                    'Unavailable',
                                    'Closed',
                                  ][row.level]
                                }
                              </button>
                            ) : (
                              <span aria-label="Not offered">—</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="legend">
            <span>— &nbsp;Not offered</span>
            <span>
              <Clock3 />
              Awaiting desk
            </span>
            <span>
              <TriangleAlert />
              Visitor flag
            </span>
          </div>
        </section>
        <section className="panel tasks">
          <div className="panelHead">
            <h2>Follow-up</h2>
            <p>Verify reports with the front desk.</p>
          </div>
          <div className="taskTabs">
            {[
              ['attention', 'Review', followup.length],
              ['sent', 'Sent', sent.length],
              ['done', 'Resolved', completed.length],
            ].map(([k, label, n]) => (
              <button key={k} onClick={() => choose(k)} aria-pressed={k === tab}>
                {label} <span>{n}</span>
              </button>
            ))}
          </div>
          <div className="taskList">
            {items.map((r, i) => {
              const done = tab === 'done'
              const title = done
                ? 'Verified at ' + clock(r.resolved)
                : tab === 'sent'
                  ? 'Requested ' + age(r.request.at, now, 0)
                  : checks[r.issue]
              return (
                <button key={r.key + i} className="task" onClick={() => chooseRow(r.key)}>
                  <span className={'taskIcon ' + (done ? 'done' : tab === 'sent' ? 'sent' : r.issue)}>
                    {done ? (
                      <CheckCheck />
                    ) : tab === 'sent' ? (
                      <Clock3 />
                    ) : r.issue === 'patient' ? (
                      <MessageSquareHeart />
                    ) : (
                      <BellRing />
                    )}
                  </span>
                  <span>
                    <strong>{rowName(r)}</strong>
                    <small>{services[r.service]}</small>
                    <small>{title}</small>
                  </span>
                  <ChevronRight />
                </button>
              )
            })}
            {!items.length && (
              <div className="nothing">
                <ClipboardCheck />
                <p>
                  {tab === 'sent'
                    ? 'No outstanding requests.'
                    : tab === 'done'
                      ? 'Completed checks will appear here.'
                      : 'No additional reports to check.'}
                </p>
              </div>
            )}
          </div>
        </section>
        <section className="panel distribution">
          <div className="panelHead">
            <h2>Where can patients go?</h2>
            <p>Only confirmed services with a current Available or Busy report count as options.</p>
          </div>
          {keys.map((s) => {
            const group = rows.filter((r) => r.service === s)
            const available = group.filter((r) => r.level < 2)
            const Icon = icons[s]
            return (
              <button key={s} className="breakdown" onClick={() => chooseRow('service:' + s)}>
                <span className={'serviceIcon ' + s}>
                  <Icon />
                </span>
                <span>{services[s]}</span>
                <span className="segments">
                  {group
                    .sort((a, b) => a.level - b.level)
                    .map((r) => (
                      <i
                        key={r.key}
                        title={r.facility.name + ' · ' + labels[r.level]}
                        className={'b' + r.level}
                      />
                    ))}
                </span>
                <b>
                  {available.length} / {group.length}
                </b>
                <ChevronRight />
              </button>
            )
          })}
          <div className="legend">
            {['Available', 'Busy', 'Very busy', 'Other'].map((l, i) => (
              <span key={l}>
                <i className={'b' + i} />
                {l}
              </span>
            ))}
          </div>
        </section>
        <section className="panel activity">
          <div className="panelHead space">
            <h2>Activity today</h2>
            <History size={20} />
          </div>
          <div className="history">
            {ops.log.map((r, i) => (
              <button key={i} onClick={() => chooseRow(r.id + '/' + r.service)}>
                <time>{clock(r.at)}</time>
                <span>
                  {r.action}
                  <small>
                    {rowName(r)} · {services[r.service]}
                  </small>
                </span>
              </button>
            ))}
            {!ops.log.length && (
              <div className="nothing">
                <History />
                <p>New desk updates and requests will appear here.</p>
              </div>
            )}
          </div>
        </section>
      </div>
      <div className="space footnote">
        <span>Citywide totals use simulated reports. Feedback is voluntary and unverified.</span>
        <button className="link" disabled={!!pending.length} onClick={() => chooseRow('reset')}>
          <RotateCcw />
          Reset demo
        </button>
      </div>
      {active && (
        <Modal title={active.facility.name} close={close}>
          <div className="stack">
            <div className="space">
              <b>{services[active.service]}</b>
              <Badge level={active.level} />
            </div>
            <div className="report stack smallGap">
              <span>
                Last desk update ·{' '}
                {active.report.updatedAt ? clock(active.report.updatedAt) : 'No report'}
              </span>
              <span>
                Crowd report ·{' '}
                {active.level < 3 ? age(active.report.crowdAt, now, 0) : 'No current report'}
              </span>
              <span>
                Registration cutoff ·{' '}
                {active.report.cutoff ? clock(active.report.cutoff) : 'Unconfirmed'}
              </span>
              <span>
                Visit feedback · {active.feedback.yes} matched, {active.feedback.no} disagreed
              </span>
              {active.report.notes[0] && <p>{active.report.notes[0]}</p>}
            </div>
            {active.feedback.unverified > 0 && (
              <p className="notice">
                A visitor flagged a discrepancy. The public status stays unchanged until staff verify it.
              </p>
            )}
            {active.request ? (
              <p className="notice">
                Sent to the desk at {clock(active.request.at)} · {checks[active.request.reason]}. Waiting
                for a new crowd report or closure.
              </p>
            ) : active.level === 6 ? (
              <p>Service hours have ended.</p>
            ) : (
              <>
                <p>
                  {checks[active.issue || 'routine']}. This request appears on the facility’s local staff
                  board.
                </p>
                <button
                  className="btn primary"
                  disabled={waiting || !online}
                  onClick={() => act('request')}
                >
                  <Send />
                  Request update
                </button>
              </>
            )}
            <Call f={active.facility} t={(x) => x} full />
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {selected.startsWith('service:') && (
        <Modal title={services[selected.split(':')[1]]} close={close}>
          <p>Current options · {clock(now)}</p>
          {rows
            .filter((r) => r.service === selected.split(':')[1])
            .sort((a, b) => a.level - b.level)
            .map((r) => (
              <button key={r.key} className="option" onClick={() => chooseRow(r.key)}>
                <div>
                  {r.facility.name}
                  <small>{r.facility.private ? 'Private · Fees apply' : 'Public'}</small>
                </div>
                <Badge level={r.level} />
                <ChevronRight />
              </button>
            ))}
        </Modal>
      )}
      {selected === 'reset' && (
        <Modal title="Reset the demo day?" close={close}>
          <div className="stack">
            <p>
              This clears all sample desk updates, requests, activity and feedback across the six
              facilities. Saved bookmarks stay in this browser.
            </p>
            <button className="btn negative" disabled={waiting} onClick={() => act('reset')}>
              Reset all demo boards
            </button>
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </main>
  )
}
