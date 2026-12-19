import React, { useState } from 'react'
import {
  CheckCircle2,
  Share2,
  Copy,
  Download,
  ThumbsUp,
  ThumbsDown,
  MessageSquareHeart,
  ArrowLeft,
  Clock3,
  Phone,
} from 'lucide-react'
import { request } from './useBoard'
import { clock, closeTime, MIN } from './model.mjs'
import { Modal, names, words, Badge } from './ui'
import { tripSummary, TripLine } from './WalkInCutoff'
import { canSuggest } from './trip.mjs'

const responses = new Map()
export function CheckVisit({ current, service, t, board }) {
  const responseKey = [board.snap.start, current.id, service, current.r.revision].join('/')
  const [answer, set] = useState(() => responses.get(responseKey) || '')
  const [sending, wait] = useState(false)
  const [error, fail] = useState('')
  if (current.level === 6 || current.level === 4) return null
  async function submit(value) {
    wait(true)
    try {
      await request('feedback', {
        answer: value,
        id: current.id,
        service,
        revision: current.r.revision,
        start: board.snap.start,
      })
      responses.set(responseKey, value)
      set(value)
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="checkVisit">
      {answer ? (
        <div role="status">
          <CheckCircle2 />
          {answer === 'yes'
            ? t(
                'Thanks for confirming this report.',
                'Salamat sa pagkumpirma.',
                'Salamat sa pagkumpirma.',
              )
            : t(
                'Flagged for city review. Only staff can change the report.',
                'Ipinasa para suriin. Staff lamang ang maaaring magbago ng ulat.',
                'Gipasa para susihon. Staff ra ang makausab sa ulat.',
              )}
        </div>
      ) : (
        <>
          <div>
            <MessageSquareHeart />
            {t(
              'Did this report match your visit?',
              'Tugma ba sa pagbisita mo ang ulat?',
              'Nisibo ba sa imong pagbisita ang ulat?',
            )}
          </div>
          <p>
            {t(
              'Send only your answer, facility and service to the demo board.',
              'Sagot, pasilidad at serbisyo lang ang ipapadala sa demo.',
              'Tubag, pasilidad ug serbisyo ra ang ipadala sa demo.',
            )}
          </p>
          <div className="line">
            <button disabled={sending || !board.online} className="btn" onClick={() => submit('yes')}>
              <ThumbsUp />
              {t('Yes', 'Oo', 'Oo')}
            </button>
            <button disabled={sending || !board.online} className="btn" onClick={() => submit('no')}>
              <ThumbsDown />
              {t('No, flag it', 'Hindi, iulat', 'Dili, ireport')}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  )
}
export function Visit({ current, service, rows, lang, t, board, close, back, type }) {
  const [result, set] = useState('')
  const [choice, choose] = useState('')
  const { now, snap, online } = board
  const backups = online
    ? rows
        .filter((o) => o.id !== current.id && canSuggest(o))
        .sort((a, b) => Number(!!a.private) - Number(!!b.private) || a.km - b.km)
    : []
  const backup = backups.find((o) => o.id === choice)
  const intro = t(
    'Demo only · Call before you travel. Get your queue number on site.',
    'Demo lamang · Tumawag muna. Sa pasilidad kunin ang numero sa pila.',
    'Demo lang · Tawag una. Sa pasilidad kuhaa ang numero sa pila.',
  )
  const title = t('Visit summary', 'Buod ng pagbisita', 'Sumaryo sa pagbisita')
  function lines(f) {
    return [
      f.name + ' · ' + type(f),
      f.address + ', Cagayan de Oro',
      f.phone,
      tripSummary(f, t),
      words[lang][f.level] +
        (f.level < 3 ? ' · ' + t('Reported', 'Iniulat', 'Giulat') + ' ' + clock(f.r.crowdAt) : ''),
      f.level < 4 && f.r.doctor ? t('Doctor in', 'May doktor', 'Naay doktor') : '',
      f.level < 4
        ? t('Service hours end at ', 'Serbisyo hanggang ', 'Serbisyo hangtod ') +
          clock(closeTime(f, service))
        : '',
      f.level < 4
        ? f.r.cutoff
          ? t('Register before ', 'Magparehistro bago ', 'Pagparehistro sa dili pa ') + clock(f.r.cutoff)
          : t('Cutoff unknown', 'Di tiyak ang cutoff', 'Wala makumpirma ang cutoff')
        : '',
      f.level < 3
        ? t('Recheck by ', 'Suriin muli sa ', 'Susiha pag-usab sa ') + clock(recheckAt(f, service))
        : '',
      f.level !== 6 ? f.r.notes[lang] || f.r.notes.find(Boolean) : '',
      'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(f.name + ', ' + f.address + ', Cagayan de Oro'),
    ]
      .filter(Boolean)
      .join('\n')
  }
  const note = [
    'MediQueue · ' + names[lang][service],
    snap.date + ' · ' + clock(now) + ' (demo)',
    intro,
    '',
    lines(current),
    ...(backup ? ['', t('Backup option', 'Ibang opsyon', 'Laing kapilian'), lines(backup)] : []),
    '',
    t(
      'Emergency? Go to the nearest ER or call 911.',
      'Emergency? Pumunta sa pinakamalapit na ER o tumawag sa 911.',
      'Emerhensya? Adto sa pinakaduol nga ER o tawag sa 911.',
    ),
  ].join('\n')
  async function copy() {
    try {
      await navigator.clipboard.writeText(note)
      set(t('Summary copied', 'Nakopya na', 'Nakopya na'))
    } catch {
      set(t('Use Download to save a copy.', 'I-download ang kopya.', 'I-download ang kopya.'))
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([note], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'MediQueue-' + snap.date + '.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    set(
      t(
        'Saved a text copy for offline use.',
        'May kopya ka para sa offline.',
        'May kopya ka para sa offline.',
      ),
    )
  }
  return (
    <Modal title={title} close={close} wide>
      <div className="stack">
        <button className="link" onClick={back}>
          <ArrowLeft />
          {current.name}
        </button>
        <p className="notice">{intro}</p>
        <div>
          <h3>{names[lang][service]}</h3>
          <p>
            {snap.date} · {clock(now)} (demo)
          </p>
        </div>
        {[current, backup].filter(Boolean).map((f) => (
          <div className="report stack smallGap" key={f.id}>
            <div className="space">
              <b>{f.name}</b>
              <Badge level={f.level} lang={lang} trip={!!f.trip.arrival} />
            </div>
            <span>
              {type(f)} · {f.address}
            </span>
            <span className="line">
              <Phone size={15} />
              {f.phone}
            </span>
            {f.level < 4 && f.r.cutoff && (
              <span>
                {t('Register before ', 'Magparehistro bago ', 'Pagparehistro sa dili pa ')}
                {clock(f.r.cutoff)}
              </span>
            )}
            {f.level < 3 && (
              <span className="line">
                <Clock3 size={15} />
                {t('Recheck by', 'Suriin muli sa', 'Susiha pag-usab sa')} {clock(recheckAt(f, service))}
              </span>
            )}
            <TripLine f={f} t={t} />
          </div>
        ))}
        {backups.length > 0 && (
          <label>
            {t('Add a backup with a current report', 'Magdagdag ng ibang opsyon', 'Pili og laing lugar')}
            <select
              value={backup?.id || ''}
              onChange={(e) => {
                choose(e.target.value)
                set('')
              }}
            >
              <option value="">{t('No backup', 'Wala', 'Wala')}</option>
              {backups.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · {type(f)} · {words[lang][f.level]}
                </option>
              ))}
            </select>
          </label>
        )}
        {choice && !backup && (
          <p role="alert">
            {t(
              'Your backup is no longer current. Choose another.',
              'Pumili ng ibang opsyon.',
              'Pagpili og lain.',
            )}
          </p>
        )}
        {!online ? (
          <p>
            {t('Reconnect to save current information.', 'Kumonekta muli.', 'Pagkonektar pag-usab.')}
          </p>
        ) : (
          <div className="actions">
            <button className="btn" onClick={copy}>
              <Copy />
              {t('Copy', 'Kopyahin', 'Kopyaha')}
            </button>
            {navigator.share && (
              <button
                className="btn"
                onClick={() =>
                  navigator.share({ title, text: note }).catch((e) => {
                    if (e.name !== 'AbortError') copy()
                  })
                }
              >
                <Share2 />
                {t('Share', 'Ibahagi', 'Ipaambit')}
              </button>
            )}
            <button className="btn primary" onClick={download}>
              <Download />
              Download
            </button>
          </div>
        )}
        {result && <p role="status">{result}</p>}
      </div>
    </Modal>
  )
}

function recheckAt(f, service) {
  return Math.min(
    closeTime(f, service),
    f.r.cutoff || Infinity,
    f.r.crowdAt + 120 * MIN,
    f.r.cutoffAt ? f.r.cutoffAt + 120 * MIN : Infinity,
  )
}
