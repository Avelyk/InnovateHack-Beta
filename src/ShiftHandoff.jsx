import React, { useEffect, useState } from 'react'
import { ArrowRight, Copy, History, ShieldCheck, Sparkles } from 'lucide-react'
import { clock, labels, MIN, services, status } from './model.mjs'
import { Badge, Modal } from './ui'
import { request } from './useBoard'
import './handoff.css'

function deskFacts(row, now) {
  if (row.level === 6) return 'Service ended at ' + clock(row.closesAt)
  const facts = []
  if (row.requestAt) facts.push('City check requested at ' + clock(row.requestAt))
  if (row.level === 4) facts.push('Awaiting confirmation today')
  else if (row.level === 5 && !row.cutoff) facts.push('Marked unavailable today')
  else if (row.cutoff && now >= row.cutoff) facts.push('Registration ended at ' + clock(row.cutoff))
  else {
    if (row.level === 3) facts.push('Fresh crowd report needed')
    if (row.crowdAt) facts.push('Line checked at ' + clock(row.crowdAt))
    facts.push(row.cutoff ? 'Register before ' + clock(row.cutoff) : 'Cutoff unconfirmed')
  }
  return facts.join(' · ')
}

function HistoryList({ events }) {
  if (!events.length) return null
  if (events.length === 1)
    return (
      <p className="shiftEvent">
        <History size={15} />
        {events[0].label} · {clock(events[0].at)}
      </p>
    )
  return (
    <details className="shiftHistory">
      <summary>
        <History size={15} />
        <span>Desk history · {events.length} recent updates</span>
      </summary>
      <ol>
        {events.map((event, i) => (
          <li key={i}>
            <time>{clock(event.at)}</time>
            {event.label}
          </li>
        ))}
      </ol>
    </details>
  )
}

export default function ShiftHandoff({ board, facility, close, review }) {
  const { snap, now, pending, online, refresh } = board
  const { configured, rows, version } = snap.handoff
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const syncing = pending.some((p) => p.id === facility.id)
  const outdated = rows.some(
    ({ level, service }) =>
      level !== status(facility, service, snap.data[facility.id][service], now),
  )
  useEffect(() => {
    if (outdated && online) refresh()
  }, [outdated, online])

  const ready = online && !syncing && !outdated
  const current = ready && result?.version === version && now - result.at < 5 * MIN
  const desks = current
    ? result.order.map(({ service, brief }) => ({
        ...rows.find((r) => r.service === service),
        brief,
      }))
    : rows

  async function generate() {
    setLoading(true)
    setError('')
    setCopyStatus('')
    try {
      setResult(await request('handoff', { id: facility.id, start: snap.start, version }))
    } catch (e) {
      if ([403, 409].includes(e.code)) await refresh()
      setError(e.code ? e.message : 'Couldn’t reach the local server. Check your connection.')
    } finally {
      setLoading(false)
    }
  }

  async function copy() {
    const lines = desks.map((row, i) =>
      [
        i + 1 + '. ' + services[row.service] + ' — ' + labels[row.level],
        deskFacts(row, now),
        row.brief,
      ].join('\n'),
    )
    try {
      await navigator.clipboard.writeText(
        [
          facility.name + ' · Demo handoff · ' + clock(result.at),
          'Gemini draft for staff review. Check against the latest board.',
          ...lines,
        ].join('\n\n'),
      )
      setCopyStatus('Copied')
    } catch {
      setCopyStatus('Select the text to copy it manually.')
    }
  }

  return (
    <Modal title="Shift handoff" close={close} wide>
      <div className="shift">
        <p className="shiftDate">
          {facility.name} · Demo · {clock(current ? Math.max(now, result.at) : now)}
        </p>
        <section className="shiftIntro" aria-live="polite">
          <h3>
            <Sparkles size={19} /> {current ? 'Suggested review order' : 'Gemini 4 Hydrogen'}
          </h3>
          {current ? (
            <>
              <p>
                Gemini draft at {clock(result.at)}. Check each suggestion against the desk history
                before acting.
              </p>
              <button className="link" onClick={copy}>
                <Copy />
                Copy handoff
              </button>
              {copyStatus && <small>{copyStatus}</small>}
            </>
          ) : (
            <>
              <p>Trace changes in each line and see which desk to check first.</p>
              {configured ? (
                <>
                  <small>
                    Only numbered desk statuses, times and recent changes go to Google. Free-tier
                    inputs may help improve its products.
                  </small>
                  <button className="btn primary" disabled={!ready || loading} onClick={generate}>
                    <Sparkles /> {loading ? 'Reviewing desks…' : 'Generate with Gemini'}
                  </button>
                </>
              ) : (
                <details>
                  <summary>Set up Gemini for this demo</summary>
                  <p>
                    Close the server window, then run <b>Start Gemini Staff.cmd</b> with a key from
                    a free-tier{' '}
                    <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer">
                      Google AI Studio
                    </a>{' '}
                    project. Desk history works without a key.
                  </p>
                </details>
              )}
            </>
          )}
        </section>
        <div role="status">
          {!ready ? (
            <p className="notice">
              {!online
                ? 'Reconnect to review the latest reports.'
                : syncing
                  ? 'Waiting for your updates to sync.'
                  : 'Refreshing desk reports…'}
            </p>
          ) : error ? (
            <p className="notice error">{error}</p>
          ) : result && !current && !loading ? (
            <p className="notice">
              The board changed or the draft expired. Generate a fresh handoff.
            </p>
          ) : null}
        </div>
        {ready &&
          desks.map((row, i) => {
            const verify = row.requestAt && row.level !== 6
            return (
              <section className="shiftDesk" key={row.service}>
                <div className="space">
                  <h3>
                    {current && <span className="shiftRank">{i + 1}</span>}
                    {services[row.service]}
                  </h3>
                  <Badge level={row.level} />
                </div>
                <p>{deskFacts(row, now)}</p>
                {current && (
                  <p className="shiftBrief">
                    <Sparkles size={15} />
                    {row.brief}
                  </p>
                )}
                <HistoryList events={row.events} />
                <button className="link" onClick={() => review(row.service, !!verify)}>
                  {verify ? (
                    <>
                      <ShieldCheck />
                      Verify report
                    </>
                  ) : (
                    <>
                      Review desk <ArrowRight />
                    </>
                  )}
                </button>
              </section>
            )
          })}
      </div>
    </Modal>
  )
}
