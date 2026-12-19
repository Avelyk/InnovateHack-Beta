import React, { useState } from 'react'
import {
  ChevronRight,
  Check,
  LogOut,
  MessageSquareText,
  ArrowLeft,
  PenLine,
  ListChecks,
  LockKeyhole,
} from 'lucide-react'
import { services, facilities, draft, status, closeTime, clock, labels, MIN } from './model.mjs'
import { Modal, icons, Badge, langs, age } from './ui'
import { checks } from './operations.mjs'
import { BellRing, ShieldCheck } from 'lucide-react'
import { request, isLocal } from './useBoard'
import ShiftHandoff from './ShiftHandoff'

export function Login({ close, done, pending }) {
  const [error, setError] = useState('')
  const [pin, setPin] = useState('')
  const [id, setId] = useState(pending[0]?.id || 'carmen')
  async function submit(e) {
    e.preventDefault()
    try {
      await request('login', { id, pin })
      done()
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <Modal title="Staff portal" close={close}>
      <form className="stack" onSubmit={submit}>
        <div className="deskIntro">
          <img src="/davao.jpg" alt="" />
          <div>
            <b>Front desk</b>
            <p>
              Update one facility and respond to the City Health Office. Changes reach other connected demo browsers.
            </p>
          </div>
        </div>
        <label>
          Facility
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {facilities.map((f) => (
              <option value={f.id} key={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {isLocal() ? 'Demo PIN' : 'Demo access code'}
          <input
            autoComplete="off"
            type="password"
            inputMode={isLocal() ? 'numeric' : 'text'}
            required
            placeholder={isLocal() ? 'Enter 4 digits' : 'Enter team access code'}
            maxLength={isLocal() ? 4 : 128}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </label>
        <div className="notice">
          {isLocal() ? <>Use <b>2468</b> for the local demo. Use sample information only.</> : 'Use the staff demo access code from your team. Sample information only.'}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary">
          <LockKeyhole />
          Sign in
        </button>
      </form>
    </Modal>
  )
}

function DraftForm({ f, service, local, close, save, now }) {
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [revisions] = useState(() =>
    Object.fromEntries(Object.entries(local).map(([s, v]) => [s, v.revision])),
  )
  const [chosen, setChosen] = useState(service || 'general')
  function create() {
    const d = draft(message, chosen)
    if (!(d.service in f.seed)) {
      setError('That service is not listed at this facility. Check the message.')
      return
    }
    setError('')
    setResult(d)
  }
  function submit(e) {
    e.preventDefault()
    const { service, ...patch } = result
    if (local[service].revision !== revisions[service])
      return setError('Another update was published. Close and review the new status first.')
    save(service, patch, revisions[service])
  }
  return (
    <Modal title={result ? 'Review today’s update' : 'Draft from a message'} close={close}>
      {!result ? (
        <div className="stack">
          <p>
            Paste a public announcement in English, Filipino or Bisaya. This local helper recognizes
            common phrases. Leave out patient names and personal details.
          </p>
          <label>
            Default service
            <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
              {Object.keys(f.seed).map((s) => (
                <option key={s} value={s}>
                  {services[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Announcement
            <textarea
              rows={4}
              maxLength={600}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="E.g. Wala si doc karon, balik ugma"
            />
          </label>
          <button className="link" onClick={() => setMessage('Wala si doc karon, balik ugma')}>
            Try a Bisaya example
          </button>
          <button className="btn primary" disabled={!message.trim()} onClick={create}>
            Create draft
            <ChevronRight />
          </button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <p className="notice">“{message}”</p>
          <p>
            Check every field. Publishing replaces the whole status for today, including the crowd report
            and notes.
          </p>
          <label>
            Service
            <select
              value={result.service}
              onChange={(e) => setResult({ ...result, service: e.target.value })}
            >
              {Object.keys(f.seed).map((s) => (
                <option key={s} value={s}>
                  {services[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Today’s status
            <select
              required
              value={result.state}
              onChange={(e) =>
                setResult({ ...result, state: e.target.value, doctor: false, crowd: null })
              }
            >
              <option value="">Choose status</option>
              <option value="on">Confirmed today</option>
              <option value="off">Unavailable today</option>
            </select>
          </label>
          {result.state === 'on' && (
            <>
              <label>
                Crowd level
                <select
                  value={result.crowd ?? ''}
                  onChange={(e) =>
                    setResult({
                      ...result,
                      crowd: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                >
                  <option value="">Unknown</option>
                  {labels.slice(0, 3).map((l, i) => (
                    <option key={l} value={i}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={result.doctor}
                  onChange={(e) => setResult({ ...result, doctor: e.target.checked })}
                />
                Doctor in today
              </label>
            </>
          )}
          <Notes notes={result.notes} change={(notes) => setResult({ ...result, notes })} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => setResult(null)}>
              Back
            </button>
            <button className="btn primary" disabled={now >= closeTime(f, result.service)}>
              Publish update
            </button>
          </div>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </Modal>
  )
}
function Notes({ notes, change }) {
  return langs.map((l, i) => (
    <label key={l}>
      {l} note
      <input
        placeholder="Optional"
        maxLength={140}
        value={notes[i]}
        onChange={(e) => change(notes.map((n, j) => (i === j ? e.target.value : n)))}
      />
    </label>
  ))
}
export default function Staff({ board, back, notify }) {
  const { snap, now, local, publish, pending, refresh } = board
  const f = facilities.find((f) => f.id === snap.staff)
  const [modal, show] = useState(null)
  const close = () => show(null)
  async function action(path) {
    try {
      await request(path, { id: f.id, start: snap.start })
      await refresh()
      if (path === 'logout') back()
      else notify('Sample reports restored')
      close()
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <main className="wrap staff">
      <div className="space">
        <button className="link" onClick={back}>
          <ArrowLeft />
          Patient view
        </button>
        <button className="btn" onClick={() => action('logout')}>
          <LogOut />
          Sign out
        </button>
      </div>
      <div className="staffHero space">
        <div>
          <span className="eyebrow">Staff portal · Demo · {clock(now)}</span>
          <h1>{f.name}</h1>
          <p>Update each walk-in service for today.</p>
        </div>
        <div className="deskActions">
          {snap.handoff && (
            <button className="btn handoffButton" onClick={() => show({ type: 'handoff' })}>
              <ListChecks />
              Shift handoff
            </button>
          )}
          <button className="btn primary" onClick={() => show({ type: 'draft' })}>
            <MessageSquareText />
            Draft from a message
          </button>
        </div>
      </div>
      {!!snap.tasks?.length && (
        <section className="requests">
          <h3>
            <BellRing />
            City verification requests
          </h3>
          {snap.tasks.map((task) => (
            <div className="space" key={task.key}>
              <div>
                <b>{services[task.service]}</b>
                <p>
                  {checks[task.reason]} · Sent at {clock(task.at)}
                </p>
              </div>
              <button
                className="btn"
                disabled={now >= closeTime(f, task.service)}
                onClick={() =>
                  show({ type: 'verify', s: task.service, revision: local[task.service].revision })
                }
              >
                <ShieldCheck />
                Verify report
              </button>
            </div>
          ))}
        </section>
      )}
      {pending.length > 0 && (
        <p className="notice">
          {pending.length} unsynced update(s) for {facilities.find((x) => x.id === pending[0].id)?.name}.{' '}
          {pending[0].id === snap.staff ? 'Waiting for a connection.' : 'Sign back in there to sync.'}{' '}
          <button className="link" onClick={() => show({ type: 'discard' })}>
            Discard
          </button>
        </p>
      )}
      <div className="stack">
        {Object.keys(f.seed).map((s) => {
          const r = local[s],
            level = status(f, s, r, now),
            Icon = icons[s]
          return (
            <section key={s} id={'desk-' + s} className="staffCard" tabIndex={-1}>
              <div className="space">
                <div className="line">
                  <div className={'serviceIcon ' + s}>
                    <Icon />
                  </div>
                  <div>
                    <h3>{services[s]}</h3>
                    <small>
                      Until {clock(closeTime(f, s))} ·{' '}
                      {r.updatedAt ? 'Updated ' + age(r.updatedAt, now, 0) : 'No report today'}
                    </small>
                  </div>
                </div>
                <Badge level={level} />
              </div>
              {level !== 6 && (
                <>
                  <div className="staffControls">
                    <button
                      className={'btn ' + (r.state === 'on' ? 'selected' : '')}
                      onClick={() => publish(s, { state: 'on' })}
                    >
                      <Check />
                      {r.state === 'on' ? 'Confirmed today' : 'Confirm today'}
                    </button>
                    <button
                      className={'btn ' + (r.state === 'off' ? 'negative' : '')}
                      onClick={() => show({ type: 'off', s, revision: r.revision })}
                    >
                      Unavailable today
                    </button>
                    {level <= 3 && (
                      <>
                        <button
                          className={'btn ' + (r.doctor ? 'selected' : '')}
                          aria-pressed={r.doctor}
                          onClick={() => publish(s, { doctor: !r.doctor })}
                        >
                          {r.doctor ? '✓ Doctor in' : 'Mark doctor in'}
                        </button>
                        <div className="seg">
                          {labels.slice(0, 3).map((l, k) => (
                            <button
                              aria-pressed={level === k}
                              key={l}
                              className={level === k ? 'b' + k : ''}
                              onClick={() => publish(s, { crowd: k })}
                            >
                              {l}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {level !== 4 && (
                      <button
                        className="link"
                        onClick={() => show({ type: 'notes', s, notes: r.notes, revision: r.revision })}
                      >
                        <PenLine />
                        Edit note
                      </button>
                    )}
                  </div>
                  {level <= 3 && (
                    <small>
                      {level === 3
                        ? 'Crowd report needed'
                        : 'Crowd report expires at ' +
                          clock(Math.min(closeTime(f, s), r.crowdAt + 120 * MIN))}{' '}
                      · {f.hospital ? 'Under 15 / 15–30 / Over 30' : 'Under 5 / 5–12 / Over 12'} waiting
                      (sample bands)
                    </small>
                  )}
                  {r.state === 'on' && (
                    <div className="cutoffRow">
                      <span>
                        Walk-in registration ·{' '}
                        {r.cutoff
                          ? (now >= r.cutoff ? 'Ended at ' : 'Before ') + clock(r.cutoff)
                          : 'Cutoff unconfirmed'}
                      </span>
                      <button
                        className="link"
                        onClick={() =>
                          show({
                            type: 'cutoff',
                            s,
                            revision: r.revision,
                            value: r.cutoff ? new Date(r.cutoff).toISOString().slice(11, 16) : '',
                          })
                        }
                      >
                        <PenLine /> Set cutoff
                      </button>
                    </div>
                  )}
                  {r.notes.some(Boolean) && <p>{r.notes.find(Boolean)}</p>}
                </>
              )}
            </section>
          )
        })}
      </div>
      <div className="space footnote">
        <span>Do not enter patient information. Sample hours and thresholds only.</span>
        <span>Reset sample data from City dashboard.</span>
      </div>
      {modal?.type === 'handoff' && snap.handoff && (
        <ShiftHandoff
          key={f.id + snap.start}
          board={board}
          facility={f}
          close={close}
          review={(s, verify) => {
            if (verify) return show({ type: 'verify', s, revision: local[s].revision })
            close()
            requestAnimationFrame(() => {
              const card = document.getElementById('desk-' + s)
              card?.focus({ preventScroll: true })
              card?.scrollIntoView({ block: 'center' })
            })
          }}
        />
      )}
      {modal?.type === 'draft' && (
        <DraftForm
          f={f}
          local={local}
          close={close}
          now={now}
          save={(...args) => {
            publish(...args)
            close()
          }}
        />
      )}
      {modal?.type === 'cutoff' && (
        <Modal title="Walk-in registration" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const [h, m] = modal.value.split(':').map(Number)
              const cutoff = (h * 60 + m) * MIN
              if (cutoff <= now || cutoff > closeTime(f, modal.s)) return
              publish(modal.s, { cutoff }, modal.revision)
              close()
            }}
          >
            <p>
              {services[modal.s]} ends at {clock(closeTime(f, modal.s))}. Set the time when the desk
              stops accepting new walk-ins today. If full now, mark the service unavailable.
            </p>
            <label>
              Register before (demo time, now {clock(now)})
              <input
                type="time"
                required
                min={new Date(now + MIN).toISOString().slice(11, 16)}
                max={new Date(closeTime(f, modal.s)).toISOString().slice(11, 16)}
                value={modal.value}
                onChange={(e) => show({ ...modal, value: e.target.value })}
              />
            </label>
            <button className="btn primary" disabled={!board.online || now >= closeTime(f, modal.s)}>
              Publish cutoff
            </button>
            <button
              className="btn"
              type="button"
              disabled={!board.online}
              onClick={() => {
                publish(modal.s, { cutoff: null }, modal.revision)
                close()
              }}
            >
              Mark cutoff unknown
            </button>
          </form>
        </Modal>
      )}
      {modal?.type === 'notes' && (
        <Modal title="Edit public note" close={close}>
          <div className="stack">
            <p>{services[modal.s]} · Do not include patient details.</p>
            <Notes notes={modal.notes} change={(notes) => show({ ...modal, notes })} />
            <button
              className="btn primary"
              onClick={() => {
                publish(modal.s, { notes: modal.notes }, modal.revision)
                close()
              }}
            >
              Publish note
            </button>
          </div>
        </Modal>
      )}
      {modal?.type === 'off' && (
        <Modal title="Mark unavailable?" close={close}>
          <div className="stack">
            <p>This clears the doctor, crowd and note for {services[modal.s]} today.</p>
            <button
              className="btn negative"
              onClick={() => {
                publish(modal.s, { state: 'off', notes: ['', '', ''] }, modal.revision)
                close()
              }}
            >
              Mark unavailable
            </button>
          </div>
        </Modal>
      )}
      {modal?.type === 'verify' && (
        <Verification
          key={modal.s}
          close={close}
          s={modal.s}
          record={local[modal.s]}
          submit={(patch) => {
            publish(modal.s, patch, modal.revision, true)
            close()
          }}
        />
      )}
      {modal?.type === 'discard' && (
        <Modal title="Discard unsynced updates?" close={close}>
          <button
            className="btn negative"
            onClick={() => {
              board.discard()
              close()
            }}
          >
            Discard all pending changes
          </button>
        </Modal>
      )}
    </main>
  )
}

function Verification({ s, record, submit, close }) {
  const [level, setLevel] = useState('')
  const [doctor, setDoctor] = useState(record.doctor)
  return (
    <Modal title="Verify service report" close={close}>
      <div className="stack">
        <h3>{services[s]}</h3>
        <p>
          Check with the desk before responding. This publishes a new report and answers the city
          request.
        </p>
        <label>
          Current situation
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">Choose a status</option>
            {[0, 1, 2, 5].map((i) => (
              <option key={i} value={i}>
                {labels[i]}
              </option>
            ))}
          </select>
        </label>
        {level !== '5' && (
          <label className="check">
            <input type="checkbox" checked={doctor} onChange={(e) => setDoctor(e.target.checked)} />
            Doctor in today
          </label>
        )}
        {record.notes.some(Boolean) && (
          <p className="notice">
            Review the current public note before publishing. Changing between confirmed and unavailable
            clears it. “{record.notes.find(Boolean)}”
          </p>
        )}
        <button
          disabled={!level}
          className="btn primary"
          onClick={() =>
            submit(level === '5' ? { state: 'off' } : { state: 'on', crowd: Number(level), doctor })
          }
        >
          Verify and publish
        </button>
      </div>
    </Modal>
  )
}
