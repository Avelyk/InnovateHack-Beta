import React, { useState, useEffect } from 'react'
import {
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Printer,
  ArrowLeft,
  Phone,
} from 'lucide-react'
import { clock, facilities, services, status, needsDoctor } from './model.mjs'
import { Badge, age, langs, names } from './ui'
const order = Object.keys(services)
export default function PublicBoard({ board }) {
  const [index, select] = useState(0)
  const [playing, play] = useState(true)
  const [lang, setLang] = useState(Number(localStorage.lang || 0))
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [message, setMessage] = useState('')
  const t = (...a) => a[lang]
  const service = order[index]

  const { snap, now, online } = board
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => select((i) => (i + 1) % order.length), 15000)
    return () => clearInterval(id)
  }, [playing])
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const rows = snap
    ? facilities
        .filter((f) => service in f.seed)
        .map((f) => {
          const r = snap.data[f.id][service]
          return { ...f, r, level: status(f, service, r, now) }
        })
        .sort((a, b) => a.level - b.level)
    : []
  async function fullscreen() {
    try {
      if (full) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setMessage('Use your browser’s full screen control.')
    }
  }
  function move(i) {
    play(false)
    select((i + order.length) % order.length)
  }
  return (
    <main className="publicBoard">
      <section className="boardActions">
        <a href="/" className="link">
          <ArrowLeft />
          {t('Find care', 'Maghanap', 'Pangita')}
        </a>
        <div className="line">
          <select
            aria-label="Display language"
            value={lang}
            onChange={(e) => setLang(Number(e.target.value))}
          >
            {langs.map((l, i) => (
              <option value={i} key={l}>
                {l}
              </option>
            ))}
          </select>
          <button
            className="btn"
            onClick={() => {
              play(false)
              window.print()
            }}
          >
            <Printer />
            {t('Print', 'I-print', 'I-print')}
          </button>
          {document.fullscreenEnabled && (
            <button className="btn" aria-label="Toggle full screen" onClick={fullscreen}>
              {full ? <Minimize2 /> : <Maximize2 />}
            </button>
          )}
        </div>
      </section>
      {message && <p>{message}</p>}
      <section className="boardBanner">
        <div>
          <div className="line">
            <img src="/mark.svg" alt="" />
            MediQueue <span>·</span> Cagayan de Oro
          </div>
          <h1>{names[lang][service]}</h1>
        </div>
        <div className="boardTime">
          <strong>{clock(now)}</strong>
          <span>
            {snap?.date} · {t('Demo reports', 'Demo lamang', 'Demo lang')}
          </span>
        </div>
      </section>
      <div className="boardControls space">
        <div className="line">
          <button className="iconBtn" aria-label="Previous service" onClick={() => move(index - 1)}>
            <ChevronLeft />
          </button>
          {order.map((s, i) => (
            <button
              className="indicator"
              key={s}
              aria-label={names[lang][s]}
              aria-pressed={i === index}
              onClick={() => move(i)}
            />
          ))}
          <button className="iconBtn" aria-label="Next service" onClick={() => move(index + 1)}>
            <ChevronRight />
          </button>
        </div>
        <button className="btn" onClick={() => play(!playing)}>
          {playing ? <Pause /> : <Play />}
          {playing
            ? t('Pause rotation', 'I-pause', 'I-pause')
            : t('Rotate every 15s', 'Palitan bawat 15s', 'Ilis kada 15s')}
        </button>
      </div>
      {!online && (
        <p className="offline">
          {t(
            'Disconnected. Reports may be outdated.',
            'Walang koneksyon. Maaaring luma ang ulat.',
            'Walay koneksyon. Posibleng daan na ang ulat.',
          )}
        </p>
      )}
      <div className="boardRows" aria-live="polite">
        {rows.map((f) => (
          <article key={f.id}>
            <div className="facilityName">
              <h3>{f.name}</h3>
              <p>
                {f.address}
                {f.private
                  ? t(' · Private, fees apply', ' · Pribado, may bayad', ' · Pribado, naay bayad')
                  : ''}
              </p>
            </div>
            <div className="boardReport">
              <Badge level={f.level} lang={lang} />
              <small>
                {f.level === 4
                  ? t('Scheduled only', 'Naka-iskedyul lang', 'Iskedyul ra')
                  : f.level === 6
                    ? ''
                    : age(f.level < 3 ? f.r.crowdAt : f.r.updatedAt, now, lang)}
              </small>
            </div>
            <div className="deskContact">
              {f.level < 4 && f.r.cutoff && (
                <span>
                  {t('Register before ', 'Magparehistro bago ', 'Pagparehistro sa dili pa ')}
                  {clock(f.r.cutoff)}
                </span>
              )}
              {f.level < 4 && needsDoctor(service) && (
                <span>
                  {f.r.doctor
                    ? t('Doctor in', 'May doktor', 'Naay doktor')
                    : t('Doctor unconfirmed', 'Hindi tiyak ang doktor', 'Wala pay kumpirmasyon')}
                </span>
              )}
              <b>
                <Phone />
                {f.phone}
              </b>
            </div>
            {f.level !== 6 && f.r.notes.some(Boolean) && (
              <p className="boardNote">{f.r.notes[lang] || f.r.notes.find(Boolean)}</p>
            )}
          </article>
        ))}
      </div>
      <div className="boardDisclaimer">
        <b>
          {t(
            'Emergency? Go to the nearest ER or call 911.',
            'Emergency? Pumunta sa pinakamalapit na ER o tumawag sa 911.',
            'Emerhensya? Adto sa pinakaduol nga ER o tawag sa 911.',
          )}
        </b>
        <p>
          {t(
            'Demo only. Call first. Get your number at the facility.',
            'Demo lang. Tumawag muna. Sa pasilidad kunin ang numero.',
            'Demo lang. Tawag una. Sa pasilidad kuhaa ang numero.',
          )}
        </p>
      </div>
    </main>
  )
}
