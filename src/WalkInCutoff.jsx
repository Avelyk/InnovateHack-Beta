import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Printer,
  BusFront,
  PhoneCall,
  CheckCircle2,
  Columns2,
  Pencil,
  X,
  Info,
} from 'lucide-react'
import { clock, closeTime, services, MIN, needsDoctor } from './model.mjs'
import { names, words } from './ui'

export function Cutoff({ r, t }) {
  return (
    <>
      {t('Register before ', 'Magparehistro bago ', 'Pagparehistro sa dili pa ')}
      {clock(r.cutoff)}
    </>
  )
}

export function TripBar({ plan, estimate, t, board, compare, expanded }) {
  const active = plan.minutes !== '' || Object.keys(plan.desks).length > 0
  const invalid =
    plan.minutes !== '' && (!Number.isInteger(Number(plan.minutes)) || plan.minutes < 1 || plan.minutes > 360)
  const label = t('Travel time in minutes', 'Tagal ng biyahe sa minuto', 'Gidugayon sa biyahe sa minutos')
  return (
    <div className="tripBar">
      <div className="tripQuestion">
        <BusFront aria-hidden="true" />
        <div>
          <strong>
            {t('Will I make the cutoff?', 'Aabot ba ako sa cutoff?', 'Makaabot pa ba ko sa cutoff?')}
          </strong>
          <small>
            {t('Walk-in Cutoff Check', 'Cutoff sa rehistro', 'Cutoff sa pagparehistro')} ·{' '}
            {t('Leaving at', 'Aalis ng', 'Gikan sa')} {clock(board.now)} (demo)
          </small>
        </div>
      </div>
      <div role="group" className="tripEstimates" aria-label={label}>
        {[20, 45, 75].map((n) => (
          <button key={n} aria-pressed={Number(plan.minutes) === n} onClick={() => estimate(String(n))}>
            {n} min
          </button>
        ))}
        <label className="tripCustom">
          <input
            aria-label={label}
            aria-invalid={invalid}
            type="number"
            min="1"
            max="360"
            step="1"
            placeholder="—"
            inputMode="numeric"
            value={plan.minutes}
            onChange={(e) => estimate(e.target.value)}
          />{' '}
          min
        </label>
        {active && (
          <button
            className="clearEstimate"
            aria-label={t('Clear trip times', 'Alisin ang oras', 'Tangtanga ang oras')}
            onClick={() => estimate('')}
          >
            <X />
          </button>
        )}
      </div>
      <button className="link compareLink" aria-expanded={expanded} onClick={compare}>
        <Columns2 />
        {expanded ? t('Close comparison', 'Isara', 'Isira') : t('Compare trips', 'Ihambing', 'Itandi')}
      </button>
      {active && (
        <small className="estimateHint" role="status">
          {invalid
            ? t(
                'Enter 1 to 360 whole minutes.',
                'Maglagay ng 1 hanggang 360 buong minuto.',
                'Pagsulat og 1 hangtod 360 ka tibuok minutos.',
              )
            : t(
                'Use an estimate for all results or edit each trip below. Include transfers and walking. Call to confirm.',
                'Puwedeng baguhin ang oras ng bawat biyahe sa ibaba. Isama ang paglipat at paglalakad. Tumawag muna.',
                'Usba ang oras sa matag biyahe sa ubos. Apila ang pagbalhin ug paglakaw. Tawag una.',
              )}
        </small>
      )}
    </div>
  )
}

export function TripLine({ f, t, edit }) {
  const { reason, arrival } = f.trip
  if (!f.minutes || !arrival) return null
  const gap = Math.abs(f.r.cutoff - arrival) / MIN
  const Icon = reason === 'before' ? CheckCircle2 : reason === 'late' || reason === 'tight' ? Clock3 : Info
  return (
    <div className={'tripLine ' + reason}>
      <Icon size={17} />
      <span>
        {f.minutes} min
        {arrival < 24 * 60 * MIN && (
          <>
            {' '}
            · {t('Arrive at', 'Dating ng', 'Abot sa')} {clock(arrival)}
          </>
        )}
      </span>
      <strong>
        {gap > 0 && ['before', 'late'].includes(reason)
          ? gap +
            ' min ' +
            (reason === 'before'
              ? t('before cutoff', 'bago ang cutoff', 'sa dili pa ang cutoff')
              : t('past cutoff', 'lampas sa cutoff', 'lapas sa cutoff'))
          : tripMessage(f, t)}
      </strong>
      {edit && (
        <button
          aria-label={t('Edit trip to ', 'Baguhin ang biyahe sa ', 'Usba ang biyahe sa ') + f.name}
          onClick={edit}
        >
          <Pencil />
          {t('Edit trip', 'Baguhin', 'Usba')}
        </button>
      )}
    </div>
  )
}

export function DeskTime({ f, t, setDesk, now, compare, editTime }) {
  const input = React.useRef()
  React.useEffect(() => {
    if (editTime) {
      input.current.focus()
      input.current.select()
    }
  }, [editTime])
  return (
    <div className="deskTime">
      <label>
        <span>
          {t('Minutes to this desk', 'Minuto papunta rito', 'Minutos paingon dinhi')}
          <small>
            {t('Walk-in Cutoff Check', 'Cutoff sa rehistro', 'Cutoff sa pagparehistro')} · {clock(now)} (demo)
          </small>
        </span>
        <input
          ref={input}
          type="number"
          inputMode="numeric"
          min="1"
          max="360"
          placeholder="—"
          value={f.minutes}
          onChange={(e) => setDesk(f.id, e.target.value)}
        />
      </label>
      {f.minutes && !f.trip.arrival ? (
        <small role="alert">
          {t(
            'Enter 1 to 360 whole minutes.',
            'Maglagay ng 1 hanggang 360 buong minuto.',
            'Pagsulat og 1 hangtod 360 ka tibuok minutos.',
          )}
        </small>
      ) : (
        <TripLine f={f} t={t} />
      )}
      <button className="link" onClick={compare}>
        <Columns2 />
        {t('Compare with another facility', 'Ihambing sa ibang pasilidad', 'Itandi sa laing pasilidad')}
      </button>
    </div>
  )
}

export function tripMessage(f, t) {
  const { reason, arrival } = f.trip
  const messages = {
    before: t('Before the cutoff', 'Bago ang cutoff', 'Sa dili pa ang cutoff'),
    late: t('Too late for this cutoff', 'Hindi aabot sa cutoff', 'Dili makaabot sa cutoff'),
    tight: t('Under 15 minutes to spare', 'Wala pang 15 minuto ang palugit', 'Ubos sa 15 minutos ang sobra'),
    ended: t('Registration has ended', 'Tapos na ang rehistro', 'Humana ang pagparehistro'),
    unknown: t('Cutoff unconfirmed', 'Di tiyak ang cutoff', 'Wala makumpirma ang cutoff'),
    stale: t(
      'Report expires before or at arrival',
      'Paso na ang ulat pagdating',
      'Daan na ang ulat inig-abot',
    ),
    doctor: t('Doctor unconfirmed', 'Di tiyak ang doktor', 'Wala makumpirma ang doktor'),
    limits: t(
      'Check the line and restrictions',
      'Alamin ang pila at mga limitasyon',
      'Susiha ang pila ug mga limitasyon',
    ),
    off: t('Service unavailable', 'Walang serbisyo', 'Walay serbisyo'),
    offline: t('Reconnect to check', 'Kumonekta muli', 'Pagkonektar pag-usab'),
    input: t(
      'Enter 1 to 360 minutes',
      'Ilagay ang 1 hanggang 360 minuto',
      'Isulat ang 1 hangtod 360 minutos',
    ),
  }
  if (reason === 'late' && f.r.cutoff === arrival)
    return t('At the cutoff', 'Sakto sa cutoff', 'Tukma sa cutoff')
  if (reason === 'input' && !f.minutes)
    return t('How long is your trip?', 'Gaano katagal ang biyahe?', 'Unsa kadugay ang biyahe?')
  return messages[reason]
}

export function tripSummary(f, t) {
  const { arrival } = f.trip
  if (!f.minutes || !arrival || arrival >= 24 * 60 * MIN) return ''
  return (
    f.minutes +
    ' min · ' +
    t('Arrive at ', 'Dating ng ', 'Abot sa ') +
    clock(arrival) +
    ' · ' +
    tripMessage(f, t)
  )
}

function Journey({ f, rows, other, choose, board, t, lang, type, service, letter, setDesk }) {
  const { online } = board
  const { r, minutes: time } = f
  const set = (value) => setDesk(f.id, value)
  const { arrival, reason, freshUntil } = f.trip
  const Icon = reason === 'before' ? CheckCircle2 : reason === 'late' || reason === 'ended' ? Clock3 : Info
  const cutoff = online && r.cutoff
  return (
    <article className="journey">
      <label className="tripPick">
        <span>
          {t('Facility', 'Pasilidad', 'Pasilidad')} {letter}
        </span>
        <select value={f.id} onChange={(e) => choose(e.target.value)}>
          {rows.map((row) => (
            <option key={row.id} value={row.id} disabled={row.id === other}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      <h2 className="onPaper">{f.name}</h2>
      <p className="tripArea">
        {type(f)} · {f.area}
      </p>
      <div className="tripInput">
        <label>
          {t('Minutes to this desk', 'Minuto papunta rito', 'Minutos paingon dinhi')}
          <input
            type="number"
            min="1"
            max="360"
            step="1"
            inputMode="numeric"
            value={time}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <div>
          {[20, 45, 75, 90].map((n) => (
            <button key={n} aria-pressed={Number(time) === n} onClick={() => set(String(n))}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="tripTimes">
        <div>
          <span>{t('Your arrival', 'Dating mo', 'Imong pag-abot')}</span>
          <b>{arrival && arrival < 86400000 ? clock(arrival) : '—'}</b>
        </div>
        <ArrowRight />
        <div>
          <span>{t('Register before', 'Magparehistro bago', 'Rehistro sa dili pa')}</span>
          <b>{cutoff ? clock(r.cutoff) : '—'}</b>
        </div>
      </div>
      <div role="status" className={'tripResult ' + reason}>
        <Icon size={22} />
        <div>
          <strong>{tripMessage(f, t)}</strong>
          <p>
            {reason === 'before'
              ? t(
                  'Timing only. Call to confirm a place.',
                  'Oras lang ito. Tumawag para tiyakin ang slot.',
                  'Oras lang kini. Tawag aron masiguro ang slot.',
                )
              : ['late', 'ended', 'off'].includes(reason)
                ? t(
                    'Ask about another session or compare a second desk.',
                    'Itanong ang susunod na iskedyul o tingnan ang iba.',
                    'Pangutana sa sunod nga iskedyul o tan-awa ang lain.',
                  )
                : reason === 'input'
                  ? t(
                      'Include transfers.',
                      'Isama ang pagsakay at paglipat.',
                      'Apila ang pagbalhin og sakyanan.',
                    )
                  : t(
                      'Check with the desk before leaving.',
                      'Magtanong muna bago umalis.',
                      'Pangutana una sa dili pa molakaw.',
                    )}
          </p>
        </div>
      </div>
      {online && (
        <>
          <div className="tripFacts">
            <span>
              {t('Service ends', 'Tapos ng serbisyo', 'Kataposan sa serbisyo')}{' '}
              <b>{clock(closeTime(f, service))}</b>
            </span>
            <span>
              {t('Cutoff reported', 'Ulat sa cutoff', 'Ulat sa cutoff')}{' '}
              <b>{r.cutoffAt ? clock(r.cutoffAt) : '—'}</b>
            </span>
            <span>
              {t('Desk status', 'Katayuan', 'Kahimtang')} <b>{words[lang][f.level]}</b>
            </span>
            {f.level < 4 && needsDoctor(service) && (
              <span>
                {t('Doctor in', 'May doktor', 'Naay doktor')}{' '}
                <b>{r.doctor ? t('Yes', 'Oo', 'Oo') : t('Unconfirmed', 'Di tiyak', 'Wala makumpirma')}</b>
              </span>
            )}
            {r.crowdAt && cutoff && f.level < 4 && (
              <span>
                {t('Recheck by', 'Suriin muli sa', 'Susiha pag-usab sa')}{' '}
                <b>{clock(Math.min(freshUntil, r.cutoff))}</b>
              </span>
            )}
          </div>
          {f.level !== 6 && r.notes.some(Boolean) && (
            <p className="notice">{r.notes[lang] || r.notes.find(Boolean)}</p>
          )}
        </>
      )}
      <div className="tripPhone">
        <PhoneCall size={16} />
        {f.phone}
      </div>
    </article>
  )
}

export default function WalkInCutoff({
  rows,
  service,
  lang,
  t,
  board,
  type,
  firstDesk,
  secondDesk,
  change,
  back,
  setDesk,
  embedded = false,
}) {
  const [a, first] = useState(firstDesk || rows[0].id)
  const [b, second] = useState(secondDesk || rows.find((f) => f.id !== a)?.id)
  const props = { rows, service, lang, t, board, type, setDesk }
  const Container = embedded ? 'section' : 'main'
  return (
    <Container className={embedded ? 'cutoffView embedded' : 'cutoffView'}>
      <div className="wrap">
        <div className="tripTop">
          <button className="link" onClick={back}>
            <ArrowLeft />
            {embedded
              ? t('Back to results', 'Balik sa mga resulta', 'Balik sa mga resulta')
              : t('Find care', 'Maghanap', 'Pangita')}
          </button>
          <span>
            Demo · {board.snap.date} · {clock(board.now)}
          </span>
        </div>
        <div className="tripTitle">
          <div className={embedded ? 'onPaper' : undefined}>
            <strong>
              <BusFront /> {t('Walk-in Cutoff Check', 'Cutoff sa rehistro', 'Cutoff sa pagparehistro')}
            </strong>
            <h1>{t('Will I make the cutoff?', 'Aabot ba ako sa cutoff?', 'Makaabot pa ba ko sa cutoff?')}</h1>
          </div>
          {!embedded && (
            <label>
              {t('Walk-in service', 'Serbisyo', 'Serbisyo')}
              <select value={service} onChange={(e) => change(e.target.value)}>
                {Object.keys(services).map((s) => (
                  <option key={s} value={s}>
                    {names[lang][s]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <h2 className={embedded ? 'embeddedService' : 'onPaper'}>{names[lang][service]}</h2>
        </div>
        <p className="tripLead">
          {t(
            'Leaving now? Enter your own time to each registration desk, including the wait for a ride, transfers and walking.',
            'Aalis ngayon? Ilagay ang oras papunta sa bawat rehistro, kasama ang paghihintay ng sasakyan, paglipat at paglalakad.',
            'Molakaw karon? Ibutang ang oras paingon sa matag rehistro, apil ang paghulat, pagbalhin og sakyanan ug paglakaw.',
          )}
        </p>
        <p className="tripNotice">
          {t(
            'Simulation only. Times are examples. No place is reserved. Do not use for care decisions.',
            'Demo lang. Halimbawa ang mga oras. Walang reserbasyon. Huwag gamitin sa pagpapasya sa pagpapagamot.',
            'Demo lang. Pananglitan ang mga oras. Walay reserbasyon. Ayaw gamita sa pagdesisyon sa pagpatambal.',
          )}
        </p>
        <div className="tripPair">
          <Journey
            {...props}
            key={'A' + a}
            letter="A"
            f={rows.find((f) => f.id === a)}
            other={b}
            choose={first}
          />
          {b && (
            <Journey
              {...props}
              key={'B' + b}
              letter="B"
              f={rows.find((f) => f.id === b)}
              other={a}
              choose={second}
            />
          )}
        </div>
        <div className="tripEnd">
          <div>
            <h3>{t('Ask the desk', 'Itanong sa staff', 'Pangutan-a ang staff')}</h3>
            <p>
              {t(
                '“Are you still accepting walk-ins for this service when I arrive? What do I need to bring?”',
                '“Tatanggap pa ba kayo ng walk-in para rito pagdating ko? Ano ang dadalhin ko?”',
                '“Modawat pa mo og walk-in para ani inig-abot nako? Unsa akong dad-on?”',
              )}
            </p>
            <p>
              {t(
                'A printout cannot update. Recheck before traveling.',
                'Hindi nagbabago ang kopya. Suriin muli bago bumiyahe.',
                'Dili mausab ang kopya. Susiha pag-usab una mobiyahe.',
              )}
            </p>
          </div>
          <button className="btn primary" disabled={!board.online} onClick={() => window.print()}>
            <Printer />
            {t('Print for family', 'I-print para sa pamilya', 'I-print para sa pamilya')}
          </button>
        </div>
      </div>
    </Container>
  )
}
