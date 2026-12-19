import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Monitor,
  Search,
  MapPin,
  ChevronDown,
  ChevronRight,
  Bookmark,
  Globe2,
  ArrowUpRight,
  SlidersHorizontal,
  ArrowUpDown,
  Check,
  Clock3,
  ChevronLeft,
  X,
  Info,
  Phone,
  CalendarClock,
  Menu,
  LocateFixed,
  UserRoundCheck,
  Siren,
  ArrowRight,
} from 'lucide-react'
import {
  facilities,
  erHospitals,
  services,
  places,
  clock,
  closeTime,
  distance,
  match,
  status,
  needsDoctor,
} from './model.mjs'
import { Badge, Modal, Directions, Call, age, icons, langs, names, words } from './ui'
import { useBoard } from './useBoard'
import City, { CityLogin } from './City'
import { Visit, CheckVisit } from './Visit'
import { Landmark, FileDown } from 'lucide-react'
import Staff, { Login } from './Staff'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import './style.css'
import PublicBoard from './PublicBoard'
import './board.css'
import './city.css'
import './care.css'
import './finder.css'
import WalkInCutoff, { Cutoff, TripBar, TripLine, DeskTime } from './WalkInCutoff'
import { canSuggest, emptyPlan, withTrip } from './trip.mjs'
import './cutoff.css'

const regular = { type: 'all', confirmed: false, available: false, doctor: false }
const km = (n) => Math.max(0.1, n).toFixed(1) + ' km'
function App() {
  const [lang, setLang] = useState(() => Number(localStorage.lang || 0))
  const t = (...strings) => strings[lang] || strings[0]
  useEffect(() => {
    document.documentElement.lang = ['en', 'fil', 'ceb'][lang]
  }, [lang])
  const [msg, say] = useState('')
  const timer = useRef()
  function notify(text) {
    say(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => say(''), 3500)
  }
  const board = useBoard(notify)
  const { snap, now, online } = board
  const [modal, show] = useState(null)
  const close = () => show(null)
  const [view, setView] = useState('find')
  const [plan, setPlan] = useState(emptyPlan)
  const [pair, setPair] = useState(null)
  const compareBox = useRef()
  const tripBar = useRef()
  function setDesk(id, value) {
    setPlan((prev) => ({ ...prev, desks: { ...prev.desks, [id]: value } }))
  }
  function compare(id) {
    close()
    if (!id && pair) return endCompare()
    const firstDesk = id || list[0]?.id || rows[0].id
    const candidates = list.length > 1 ? list : rows
    const other =
      candidates.find((f) => f.id !== firstDesk && canSuggest(f)) ??
      candidates.find((f) => f.id !== firstDesk)
    setPair({ firstDesk, secondDesk: other?.id })
    requestAnimationFrame(() => {
      compareBox.current?.focus({ preventScroll: true })
      compareBox.current?.scrollIntoView({ block: 'start' })
    })
  }
  function endCompare() {
    setPair(null)
    requestAnimationFrame(() => tripBar.current?.querySelector('.compareLink')?.focus())
  }
  const [service, setService] = useState('general')
  const [saved, setSaved] = useState(() => JSON.parse(localStorage.favorites || '[]'))
  const [place, locate] = useState('Cagayan de Oro')
  const [gps, setGps] = useState(null)
  const [query, write] = useState('')
  const [term, search] = useState('')
  const [sort, sortBy] = useState('status')
  const [filters, filter] = useState(regular)
  const [draft, edit] = useState(regular)
  const results = useRef()
  const staff = view === 'staff' && snap?.staff
  const city = view === 'city' && snap?.ops
  const launched = useRef(false)
  useEffect(() => {
    if (!snap || launched.current) return
    launched.current = true
    const entry = new URLSearchParams(window.location.search)
    if (entry.has('cutoff') || entry.has('abot')) {
      setPlan({ minutes: '', desks: { carmen: '75', borja: '90' } })
      setView('cutoff')
    } else if (entry.has('city')) {
      if (snap.ops) setView('city')
      else show('cityLogin')
    } else if (entry.has('staff')) {
      if (snap.staff) setView('staff')
      else show('login')
    }
  }, [snap])
  const bookmarks = view === 'saved'
  const emergency = () => show('urgent')
  const origin = gps || places[place]
  const location = gps
    ? t('My location', 'Lokasyon ko', 'Akong lokasyon')
    : place === 'Cagayan de Oro'
      ? t('City center', 'Sentro', 'Sentro')
      : place
  const totalFilters = Object.keys(regular).filter((k) => filters[k] !== regular[k]).length
  const sortOptions = {
    status: t('Availability', 'Availability', 'Availability'),
    distance: t('Nearest first', 'Pinakamalapit', 'Pinakaduol'),
    recent: t('Last updated', 'Pinakabago', 'Pinakabag-o'),
  }
  const type = (f) =>
    f.private
      ? t('Private · Fees apply', 'Pribado · May bayad', 'Pribado · Naay bayad')
      : f.hospital
        ? t('Public hospital', 'Pampublikong ospital', 'Pampublikong ospital')
        : t('Health center', 'Health center', 'Health center')
  const rows = (snap ? facilities : [])
    .filter((f) => service in f.seed)
    .map((f) => {
      const r = snap.data[f.id][service]
      return withTrip(
        { ...f, r, km: distance(origin, f.point), level: status(f, service, r, now) },
        service,
        now,
        online,
        plan,
      )
    })
  const matches = (f) =>
    (f.name + ' ' + f.area + ' ' + f.address + ' ' + f.id).toLowerCase().includes(term.toLowerCase())
  const list = rows
    .filter(
      (f) =>
        (!bookmarks || saved.includes(f.id)) &&
        matches(f) &&
        (!filters.confirmed || f.level < 4) &&
        (!filters.available || f.level === 0) &&
        (!filters.doctor || (f.level < 4 && f.r.doctor)) &&
        (filters.type === 'all' ||
          (filters.type === 'hospital' ? f.hospital : filters.type === 'public' ? !f.private : !f.hospital)),
    )
    .sort(
      (a, b) =>
        (sort === 'status'
          ? a.level - b.level
          : sort === 'recent'
            ? (b.r.updatedAt || 0) - (a.r.updatedAt || 0)
            : 0) || a.km - b.km,
    )

  const current = rows.find((f) => f.id === modal?.id)
  const confirmed = t('Confirmed today', 'Kumpirmado ngayon', 'Kumpirmado karon')
  const doctor = t('Doctor in', 'May doktor', 'Naay doktor')
  const unknown = t('Doctor unconfirmed', 'Di tiyak ang doktor', 'Wala pay kumpirmasyon sa doktor')
  const warning = t(
    'Demo data only. Call before traveling.',
    'Demo lamang. Tumawag bago bumiyahe.',
    'Demo lang. Tawag una sa pagbiyahe.',
  )
  const info = t('How it works', 'Paano gamitin', 'Unsaon paggamit')
  const found = t('Find care', 'Maghanap', 'Pangita')
  const fav = t('Saved', 'Naka-save', 'Gi-save')
  const portal = () => {
    if (snap?.staff) go('staff')
    else show('login')
  }
  function go(next) {
    close()
    setPair(null)
    setView(next)
    write('')
    search('')
    filter(regular)
    window.scrollTo(0, 0)
  }
  function showResults() {
    requestAnimationFrame(() => {
      results.current?.focus({ preventScroll: true })
      results.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    })
  }
  function compareCarmen() {
    setPair(null)
    filter(regular)
    write('Carmen')
    search('Carmen')
    setService('general')
    showResults()
  }
  function select(s) {
    setPair(null)
    setService(s)
    if (modal) {
      write('')
      search('')
    }
    close()
    if (modal?.suggestion || modal === 'unknown' || (!modal && window.innerWidth <= 700)) showResults()
  }
  function toggle(id) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    setSaved(next)
    localStorage.favorites = JSON.stringify(next)
    notify(
      next.includes(id)
        ? t('Facility saved', 'Na-save', 'Na-save')
        : t('Removed from saved', 'Inalis sa naka-save', 'Gitangtang sa gi-save'),
    )
  }
  function saveButton(f) {
    const on = saved.includes(f.id)
    return (
      <button
        className={'iconBtn save ' + (on ? 'on' : '')}
        aria-pressed={on}
        aria-label={(on ? 'Unsave ' : 'Save ') + f.name}
        onClick={() => toggle(f.id)}
      >
        <Bookmark fill={on ? 'currentColor' : 'none'} />
      </button>
    )
  }
  function submit(e) {
    e.preventDefault()
    setPair(null)
    const q = query.trim().toLowerCase()
    const s = match(q)
    if (s === 'urgent') {
      write('')
      search('')
      emergency()
      return
    }
    if (q && s && !facilities.some((f) => f.name.toLowerCase().includes(q) || f.id === q)) {
      show({ suggestion: s })
      return
    }
    if (
      q &&
      !facilities.some((f) =>
        (f.name + ' ' + f.area + ' ' + f.address + ' ' + f.id).toLowerCase().includes(q),
      )
    ) {
      show('unknown')
      return
    }
    search(query.trim())
    showResults()
  }
  function useGPS() {
    if (!navigator.geolocation) {
      show('noGPS')
      return
    }
    show('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPlan(emptyPlan)
        setPair(null)
        setGps([coords.latitude, coords.longitude])
        show((v) => (v === 'locating' ? null : v))
      },
      () => show((v) => (v === 'locating' ? 'noGPS' : v)),
      { timeout: 10000 },
    )
  }
  const nav = (
    <>
      <button className={view === 'find' ? 'active' : ''} onClick={() => go('find')}>
        {found}
      </button>
      <button className={bookmarks ? 'active' : ''} onClick={() => go('saved')}>
        <Bookmark />
        {fav}
        {saved.length > 0 && <span className="num">{saved.length}</span>}
      </button>
      <button className="howLink" onClick={() => show('help')}>
        {info}
      </button>
    </>
  )
  const language = (
    <button className="language" onClick={() => show('language')}>
      <Globe2 />
      <span>{langs[lang]}</span>
      <strong>{['EN', 'FIL', 'BIS'][lang]}</strong> <ChevronDown size={14} />
    </button>
  )
  const portals = (
    <div className="mobileLinks">
      <button className="portal" onClick={portal}>
        <UserRoundCheck /> Staff portal
      </button>
      <button className="cityLink" onClick={() => (snap?.ops ? go('city') : show('cityLogin'))}>
        <Landmark /> City dashboard
      </button>
      <a href="/?display" target="_blank" rel="noreferrer">
        <Monitor />
        Public display
        <ArrowUpRight />
      </a>
    </div>
  )
  const team = t('For staff', 'Para sa staff', 'Para sa staff')
  const emergencyButton = (
    <button className="emergency" onClick={emergency}>
      <Phone size={16} />
      <span>{t('Emergency', 'Emergency', 'Emerhensya')}</span> 911
    </button>
  )
  const demo = (
    <button className="demo" onClick={() => show('help')}>
      {t('Demo data', 'Demo lang', 'Demo lang')}
      <Info size={14} />
    </button>
  )
  const statusLine = (f) =>
    f.level === 6
      ? t('Closed for today', 'Sarado na', 'Sirado na')
      : f.r.cutoff && now >= f.r.cutoff
        ? t('Registration ended', 'Tapos na ang rehistro', 'Humana ang pagparehistro')
        : f.level === 5
          ? t('Not available today', 'Wala ngayon', 'Wala karon')
          : f.level === 4
            ? t('Scheduled, not confirmed', 'Naka-iskedyul pa lang', 'Gieskedyul pa lang')
            : f.r.doctor
              ? doctor
              : !needsDoctor(service)
                ? confirmed
                : unknown
  const hours = (f) =>
    f.level >= 5 ? (
      t('Check schedule', 'Iskedyul', 'Iskedyul')
    ) : f.level === 4 ? (
      '8 AM – ' + clock(closeTime(f, service))
    ) : f.r.cutoff ? (
      <Cutoff r={f.r} t={t} />
    ) : (
      t('Service until ', 'Serbisyo hanggang ', 'Serbisyo hangtod ') + clock(closeTime(f, service))
    )
  const when = (f) =>
    f.level === 6
      ? clock(closeTime(f, service))
      : f.level === 4
        ? t('No report yet', 'Wala pang ulat', 'Wala pay ulat')
        : age(f.level < 3 ? f.r.crowdAt : f.r.updatedAt, now, lang)
  function alternatives(f) {
    const others = rows
      .filter((o) => canSuggest(o) && o.id !== f.id)
      .sort((a, b) => distance(f.point, a.point) - distance(f.point, b.point))
      .slice(0, 2)
    return (
      <div className="stack smallGap">
        <h3>{t('Less busy nearby', 'Mas maikli ang pila', 'Mas gamay ang pila')}</h3>
        {others.length ? (
          others.map((o) => (
            <button className="option" key={o.id} onClick={() => show({ id: o.id })}>
              <div>
                {o.name}
                <small>
                  {type(o)} · {km(distance(f.point, o.point))}
                </small>
              </div>
              <Badge level={o.level} lang={lang} />
              <ChevronRight />
            </button>
          ))
        ) : (
          <p>
            {t(
              'No recent reports of shorter lines.',
              'Walang ulat ng mas maikling pila.',
              'Walay bag-ong balita sa mas mubo nga pila.',
            )}
          </p>
        )}
      </div>
    )
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go('find')}>
            <img src="/mark.svg" alt="" />
            Medi<span>Queue</span>
          </button>
          <nav>{nav}</nav>
          <div className="tools">
            {language}
            {emergencyButton}
            <button className="team" onClick={() => show('portals')}>
              {team}
              <ChevronDown />
            </button>
            <button className="mobileMenu iconBtn" aria-label="Menu" onClick={() => show('menu')}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {!online && (
        <div className="offline">
          {t(
            'Connection lost. Reports may be outdated.',
            'Walang koneksyon. Maaaring luma ang ulat.',
            'Walay koneksyon. Posibleng daan na ang ulat.',
          )}{' '}
          <button className="link" onClick={board.refresh}>
            Retry
          </button>
        </div>
      )}
      {city ? (
        <City board={board} notify={notify} back={() => go('find')} />
      ) : staff ? (
        <Staff board={board} back={() => go('find')} notify={notify} />
      ) : view === 'cutoff' && snap ? (
        <WalkInCutoff
          key={service + snap.start}
          {...{ rows, service, lang, t, board, type, setDesk }}
          change={setService}
          back={() => go('find')}
        />
      ) : (
        <main className="finder">
          {!bookmarks ? (
            <section className="hero">
              <div className="wrap welcome">
                <img className="heroPhoto" src="/family.jpg" alt="" fetchPriority="high" />
                <div className="copy">
                  <h1>
                    {t('Find care in', 'Magpagamot sa', 'Pagpatambal sa')} <br />
                    Cagayan de Oro
                  </h1>
                  <p>
                    {t(
                      'Check the line, see if a doctor is in and find out if you can arrive before registration ends.',
                      'Tingnan ang pila, alamin kung may doktor at kung aabot ka sa pagpaparehistro.',
                      'Tan-awa ang pila, kung naay doktor ug kung makaabot ka sa pagparehistro.',
                    )}
                  </p>
                  <form className="search" onSubmit={submit}>
                    <Search />
                    <input
                      aria-label={t(
                        'Search for a service or facility',
                        'Maghanap ng serbisyo o klinika',
                        'Pangita og serbisyo o klinika',
                      )}
                      placeholder={t('Service or facility name', 'Serbisyo o klinika', 'Serbisyo o klinika')}
                      value={query}
                      onChange={(e) => {
                        write(e.target.value)
                        if (!e.target.value) search('')
                      }}
                      maxLength={90}
                    />
                    {query && (
                      <button
                        type="button"
                        className="iconBtn"
                        aria-label="Clear search"
                        onClick={() => {
                          write('')
                          search('')
                        }}
                      >
                        <X />
                      </button>
                    )}
                    <button className="btn primary">{t('Search', 'Hanapin', 'Pangita')}</button>
                  </form>
                </div>
              </div>
            </section>
          ) : (
            <section className="wrap savedTitle">
              <button className="link" onClick={() => go('find')}>
                <ChevronLeft />
                {found}
              </button>
              <h1>{t('Saved facilities', 'Mga naka-save na pasilidad', 'Mga gi-save nga pasilidad')}</h1>
            </section>
          )}
          <section ref={results} tabIndex={-1} className="wrap results">
            <div
              className="services"
              role="group"
              aria-label={t('Choose a service', 'Pumili ng serbisyo', 'Pili og serbisyo')}
            >
              {Object.keys(services).map((s) => {
                const Icon = icons[s]
                return (
                  <button
                    key={s}
                    className={'service ' + (s === service ? 'chosen' : '')}
                    aria-pressed={s === service}
                    onClick={() => select(s)}
                  >
                    <Icon />
                    <span>{names[lang][s]}</span>
                  </button>
                )
              })}
            </div>
            {snap && (list.length > 0 || pair) && (
              <div ref={tripBar}>
                <TripBar
                  {...{ plan, t, board }}
                  estimate={(minutes) => setPlan({ minutes, desks: {} })}
                  compare={() => compare()}
                  expanded={!!pair}
                />
                {pair && (
                  <div
                    className="inlineCompare"
                    tabIndex={-1}
                    ref={compareBox}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') endCompare()
                    }}
                  >
                    <WalkInCutoff
                      key={pair.firstDesk + service + snap.start}
                      {...pair}
                      embedded
                      {...{ rows, service, lang, t, board, type, setDesk }}
                      back={endCompare}
                    />
                  </div>
                )}
              </div>
            )}
            <div className="resultHead space">
              <div className="line resultIntro">
                <h2 aria-live="polite">
                  {term
                    ? '“' + term + '”'
                    : bookmarks
                      ? names[lang][service]
                      : t('Nearby facilities', 'Malapit na pasilidad', 'Duol nga pasilidad')}
                  <span className="resultCount"> ({list.length})</span>
                </h2>
                {term && (
                  <button
                    className="iconBtn clearTerm"
                    aria-label={t('Show all facilities', 'Ipakita lahat', 'Ipakita tanan')}
                    onClick={() => {
                      write('')
                      search('')
                    }}
                  >
                    <X />
                  </button>
                )}
                {demo}
                <button className="link erLink" onClick={emergency}>
                  <Siren size={16} />
                  {t('View ER hospitals', 'Mga ospital na may ER', 'Mga ospital nga naay ER')}
                </button>
              </div>
              <div className="line controls">
                <button className="location" onClick={() => show('location')}>
                  <MapPin />
                  <span>
                    <span className="fromLabel">{t('From', 'Mula sa', 'Gikan sa')} </span>
                    {location}
                  </span>
                  <ChevronDown />
                </button>
                <button
                  className={'btn ' + (totalFilters ? 'selected' : '')}
                  onClick={() => {
                    edit(filters)
                    show('filter')
                  }}
                >
                  <SlidersHorizontal />
                  {t('Filters', 'Salain', 'Pagsala')}
                  {totalFilters ? ' (' + totalFilters + ')' : ''}
                </button>
                <button
                  className="btn sortBy"
                  aria-label={t('Sort by', 'Ayos', 'Han-ay') + ' ' + sortOptions[sort]}
                  onClick={() => show('sort')}
                >
                  <ArrowUpDown />
                  <span>
                    <span className="muted sortLabel">{t('Sort by', 'Ayos', 'Han-ay')}: </span>
                    <span className="sortValue">{sortOptions[sort]}</span>
                    <span className="sortShort">{t('Sort', 'Ayos', 'Han-ay')}</span>
                  </span>
                  <ChevronDown />
                </button>
              </div>
            </div>
            {!!list.length && list.every((f) => f.level >= 3) && (
              <p className="notice">
                {t(
                  'No current crowd reports for these results. Call first.',
                  'Walang bagong ulat sa pila. Tumawag muna.',
                  'Walay bag-ong ulat sa pila. Tawag una.',
                )}
              </p>
            )}
            <div className="directory">
              {list.map((f) => (
                <article className="card" key={f.id}>
                  <div className="identity">
                    <h3>
                      <button className="cardMain" onClick={() => show({ id: f.id })}>
                        {f.name}
                      </button>
                    </h3>
                    <div className="address">
                      <MapPin />
                      {km(f.km)} <i /> {f.area} <i /> {type(f)}
                    </div>
                  </div>
                  <div className="cardTop">
                    <Badge level={f.level} lang={lang} trip={!!f.trip.arrival} />
                    <span className="timestamp">{when(f)}</span>
                  </div>
                  <div className="details">
                    <span>
                      {f.level < 4 ? <UserRoundCheck /> : <CalendarClock />}
                      {statusLine(f)}
                    </span>
                    {f.level < 4 && (
                      <span>
                        <Clock3 />
                        {hours(f)}
                      </span>
                    )}
                  </div>
                  <div className="cardFoot">
                    <Call f={f} t={t} />
                    <Directions f={f} t={t} />
                    <button className="link" onClick={() => show({ id: f.id })}>
                      {t('Details', 'Detalye', 'Detalye')}
                      <ChevronRight />
                    </button>
                  </div>
                  {saveButton(f)}
                  <TripLine f={f} t={t} edit={() => show({ id: f.id, editTime: true })} />
                  {f.level < 6 && f.r.notes.some(Boolean) && (
                    <div className="noteText">{f.r.notes[lang] || f.r.notes.find(Boolean)}</div>
                  )}
                </article>
              ))}
            </div>
            {!list.length && (
              <div className="empty stack">
                <Search />
                <h3>
                  {!snap
                    ? 'Connecting…'
                    : bookmarks && !saved.length
                      ? t('No saved facilities yet', 'Wala pang naka-save', 'Wala pay gi-save')
                      : t('No matching facilities', 'Walang nahanap', 'Walay nakit-an')}
                </h3>
                <p>
                  {bookmarks && !saved.length
                    ? t(
                        'Use the bookmark beside a facility to find it here later.',
                        'I-bookmark ang pasilidad para makita rito.',
                        'I-bookmark ang pasilidad aron makita dinhi.',
                      )
                    : term && !rows.some(matches)
                      ? t(
                          'This facility does not list ' +
                            names[lang][service] +
                            '. Your service choice has been kept.',
                          'Wala ang serbisyong ito sa nahanap na pasilidad.',
                          'Wala kini nga serbisyo sa maong pasilidad.',
                        )
                      : t(
                          'Try another service or change your filters.',
                          'Subukan ang ibang serbisyo o filter.',
                          'Sulayi ang laing serbisyo o filter.',
                        )}
                </p>
                <button className="btn" onClick={() => go('find')}>
                  {t('Show all facilities', 'Ipakita lahat', 'Ipakita tanan')}
                </button>
              </div>
            )}
            <p className="footnote">
              <Info />
              {warning}{' '}
              {t(
                'Queue numbers are issued at the facility.',
                'Sa pasilidad kinukuha ang numero sa pila.',
                'Sa pasilidad kuhaa ang numero sa pila.',
              )}
            </p>
          </section>
          {!bookmarks && (
            <section className="wrap familyGuide">
              <img loading="lazy" alt="" src="/consultation.jpg" />
              <div>
                <h2>
                  {t(
                    'Taking Nanay for a check-up?',
                    'Sasamahan si Nanay sa check-up?',
                    'Kuyogan si Nanay sa pagpa-check-up?',
                  )}
                </h2>
                <p>
                  {t(
                    'It’s check-up day in Carmen. Before you and Nanay catch a jeepney, compare the health center with J.R. Borja General Hospital. Call ahead, then share the visit details with your family.',
                    'Araw ng check-up sa Carmen. Bago kayo sumakay ni Nanay sa jeep, ikumpara ang health center at J.R. Borja General Hospital. Tumawag muna at ibahagi sa pamilya ang detalye ng pagbisita.',
                    'Adlaw sa check-up sa Carmen. Sa dili pa mo mosakay ni Nanay og jeep, itandi ang health center ug J.R. Borja General Hospital. Tawag una ug ipaambit sa pamilya ang detalye sa pagbisita.',
                  )}
                </p>
                <button className="link" onClick={compareCarmen}>
                  {t(
                    'Compare care in Carmen',
                    'Ikumpara ang mga pasilidad sa Carmen',
                    'Itandi ang mga pasilidad sa Carmen',
                  )}{' '}
                  <ArrowRight />
                </button>
              </div>
            </section>
          )}
        </main>
      )}
      <footer>
        <div className="wrap space">
          <button onClick={emergency}>
            <Siren />{' '}
            {t(
              'Need urgent care? Go to the nearest ER or call 911.',
              'Emergency? Pumunta sa pinakamalapit na ER o tumawag sa 911.',
              'Emerhensya? Adto sa pinakaduol nga ER o tawag sa 911.',
            )}
          </button>
          <a className="link" href="/?display" target="_blank" rel="noreferrer">
            <Monitor />
            {t('Public display', 'Pampublikong display', 'Pampublikong display')}
          </a>
          <button className="link" onClick={() => show('help')}>
            {info}
          </button>
          <button className="link" onClick={() => show('privacy')}>
            {t('Privacy & sources', 'Privacy at sanggunian', 'Privacy ug mga tinubdan')}
          </button>
        </div>
      </footer>
      {modal === 'portals' && (
        <Modal title={team} close={close}>
          {portals}
        </Modal>
      )}
      {modal === 'menu' && (
        <Modal title="MediQueue" close={close}>
          <div className="mobileLinks">
            {nav}
            {portals}
          </div>
        </Modal>
      )}
      {modal === 'cityLogin' && (
        <CityLogin
          close={close}
          done={async () => {
            await board.refresh()
            go('city')
          }}
        />
      )}
      {modal === 'login' && (
        <Login
          close={close}
          pending={board.pending}
          done={async () => {
            await board.refresh()
            go('staff')
          }}
        />
      )}
      {modal === 'language' && (
        <Modal title="Language" close={close}>
          {langs.map((l, i) => (
            <button
              key={l}
              className="option"
              onClick={() => {
                setLang(i)
                localStorage.lang = i
                close()
              }}
            >
              {l}
              {i === lang && <Check />}
            </button>
          ))}
        </Modal>
      )}
      {modal === 'sort' && (
        <Modal title={t('Sort facilities', 'Ayusin ang listahan', 'Han-aya ang listahan')} close={close}>
          {Object.entries(sortOptions).map(([id, name]) => (
            <button
              key={id}
              className="option"
              onClick={() => {
                sortBy(id)
                close()
              }}
            >
              {name}
              {sort === id && <Check />}
            </button>
          ))}
        </Modal>
      )}
      {modal === 'filter' && (
        <Modal title={t('Filters', 'Salain', 'Pagsala')} close={close}>
          <div className="stack">
            <label>
              {t('Facility type', 'Uri ng pasilidad', 'Klase sa pasilidad')}
              <select value={draft.type} onChange={(e) => edit({ ...draft, type: e.target.value })}>
                <option value="all">{t('All facilities', 'Lahat', 'Tanan')}</option>
                <option value="public">{t('Public only', 'Pampubliko lang', 'Pampubliko lang')}</option>
                <option value="center">Health centers</option>
                <option value="hospital">{t('Hospitals', 'Ospital', 'Ospital')}</option>
              </select>
            </label>
            {Object.entries({ confirmed, available: words[lang][0], doctor }).map(([key, value]) => (
              <label className="check" key={key}>
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={() => edit({ ...draft, [key]: !draft[key] })}
                />
                {value}
              </label>
            ))}
            <div className="actions">
              <button className="btn" onClick={() => edit(regular)}>
                Reset
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  filter(draft)
                  close()
                }}
              >
                {t('Show results', 'Ipakita', 'Ipakita')}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {['location', 'locating', 'noGPS'].includes(modal) && (
        <Modal title={t('Your starting point', 'Saan ka manggagaling?', 'Asa ka gikan?')} close={close}>
          <p>
            {t(
              'Distances are approximate, measured in a straight line. Your location stays in this tab.',
              'Tantya lang ang tuwid na distansya. Hindi sine-save ang lokasyon.',
              'Banabana lang sa tul-id nga distansya. Dili tipigan ang lokasyon.',
            )}
          </p>
          <button className="option teal" disabled={modal === 'locating'} onClick={useGPS}>
            <LocateFixed />
            {modal === 'locating'
              ? 'Locating…'
              : t('Use my location', 'Gamitin ang lokasyon ko', 'Gamita akong lokasyon')}
          </button>
          {modal === 'noGPS' && (
            <p className="error">
              {t(
                'Location unavailable. Select an area below.',
                'Pumili ng lugar sa ibaba.',
                'Pili og lugar sa ubos.',
              )}
            </p>
          )}
          {Object.keys(places).map((p) => (
            <button
              className="option"
              key={p}
              onClick={() => {
                locate(p)
                if (gps || p !== place) {
                  setPlan(emptyPlan)
                  setPair(null)
                }
                setGps(null)
                close()
              }}
            >
              {p}
              {p === 'Cagayan de Oro' ? ' · City center' : ''}
              {!gps && place === p && <Check />}
            </button>
          ))}
        </Modal>
      )}
      {(modal?.suggestion || modal === 'unknown') && (
        <Modal
          title={
            modal.suggestion
              ? t('Is this the service you need?', 'Ito ba ang serbisyo?', 'Kini ba ang serbisyo?')
              : t('Choose a service', 'Pumili ng serbisyo', 'Pili og serbisyo')
          }
          close={close}
        >
          <p>
            {t(
              'MediQueue can match service names. It cannot assess symptoms or urgency.',
              'Hindi sinusuri ng MediQueue ang sintomas o pagkaapurahan.',
              'Dili makasusi sa sintomas o pagkaapurado ang MediQueue.',
            )}
          </p>
          {modal.suggestion && (
            <button className="btn primary match" onClick={() => select(modal.suggestion)}>
              {names[lang][modal.suggestion]}
              <ArrowRight />
            </button>
          )}
          {Object.keys(services)
            .filter((s) => s !== modal.suggestion)
            .map((s) => (
              <button className="option" key={s} onClick={() => select(s)}>
                {names[lang][s]}
                <ChevronRight />
              </button>
            ))}
          <button className="urgentLink" onClick={emergency}>
            {t('Unsure or need urgent care?', 'Hindi sigurado o emergency?', 'Dili sigurado o emerhensya?')}{' '}
            911
          </button>
        </Modal>
      )}
      {modal === 'urgent' && (
        <Modal title={t('Emergency care', 'Emergency', 'Emerhensya')} close={close} wide>
          <div className="stack">
            <p>
              {t(
                'Go to the nearest emergency room or call Oro Rescue now. Do not wait for a crowd update.',
                'Pumunta sa pinakamalapit na ER o tumawag sa Oro Rescue ngayon. Huwag hintayin ang ulat sa pila.',
                'Adto sa pinakaduol nga ER o tawag sa Oro Rescue karon. Ayaw hulata ang balita sa pila.',
              )}
            </p>
            <a href="tel:911" className="btn danger">
              <Phone />
              Oro Rescue · 911
            </a>
            <a href="tel:+639177705044" className="btn">
              <Phone />
              0917 770 5044
            </a>
            <section className="stack smallGap">
              <h3>{t('ER hospitals', 'Mga ospital na may ER', 'Mga ospital nga naay ER')}</h3>
              {erHospitals.map((f) => (
                <div key={f.id} className="stack smallGap erHospital">
                  <div>
                    <strong>{f.name}</strong>
                    <p>{f.address}</p>
                  </div>
                  <div className="line">
                    <Call
                      f={f}
                      t={t}
                      full
                      phone={f.erPhone}
                      label={f.erPhone ? 'ER' : t('Main line', 'Telepono ng ospital', 'Telepono sa ospital')}
                    />
                    <Directions f={f} t={t} />
                  </div>
                </div>
              ))}
            </section>
            <a
              className="btn"
              target="_blank"
              rel="noreferrer"
              href="https://www.google.com/maps/search/?api=1&query=emergency+room+near+me"
            >
              <MapPin />
              {t('Find nearby ERs on Google Maps', 'Mga ER sa Google Maps', 'Duol nga ER sa Google Maps')}
              <ArrowUpRight />
            </a>
            <a className="link" href="https://cdrrmd.cagayandeoro.gov.ph/" target="_blank" rel="noreferrer">
              CDRRMD · Cagayan de Oro
              <ArrowUpRight />
            </a>
          </div>
        </Modal>
      )}
      {current && modal.visit && (
        <Visit
          current={current}
          rows={rows}
          board={board}
          service={service}
          t={t}
          lang={lang}
          type={type}
          close={close}
          back={() => show({ id: current.id })}
        />
      )}
      {current && !modal.visit && (
        <Modal key={current.id + service} wide title={current.name} close={close}>
          <div className="stack">
            <div className="space">
              <p>
                {current.address} · {km(current.km)}
                <br />
                {type(current)}
              </p>
              {saveButton(current)}
            </div>
            <div className="report stack smallGap">
              <div className="space">
                <b>{names[lang][service]}</b>
                <Badge level={current.level} lang={lang} trip={!!current.trip.arrival} />
              </div>
              <span>{statusLine(current)}</span>
              {current.level < 3 && (
                <span>
                  {t('Crowd updated', 'Ulat sa pila', 'Ulat sa pila')} · {when(current)}
                </span>
              )}
              {current.level === 5 && <span>{when(current)}</span>}
              {current.level < 4 && (
                <span>
                  {confirmed} · {clock(current.r.confirmedAt)}
                </span>
              )}
              <span>
                {t('Sample hours', 'Oras sa demo', 'Oras sa demo')} · 8:00 AM –{' '}
                {clock(closeTime(current, service))}
              </span>
              {current.level < 4 && (
                <span>
                  {current.r.cutoff ? (
                    <Cutoff r={current.r} t={t} />
                  ) : (
                    t('Registration cutoff unconfirmed', 'Di tiyak ang cutoff', 'Wala makumpirma ang cutoff')
                  )}
                </span>
              )}
              {current.level !== 6 && current.r.notes.some(Boolean) && (
                <p className="notice">{current.r.notes[lang] || current.r.notes.find(Boolean)}</p>
              )}
            </div>
            <DeskTime
              f={current}
              {...{ t, setDesk, now }}
              editTime={modal.editTime}
              compare={() => compare(current.id)}
            />
            {online && [2, 5, 6].includes(current.level) && alternatives(current)}
            <p>
              {warning}{' '}
              {t(
                'The times above use the demo clock.',
                'Oras sa demo ang nakalagay.',
                'Oras sa demo ang gigamit.',
              )}
            </p>
            <div className="actions">
              <Call full f={current} t={t} />
              <Directions full f={current} t={t} />
            </div>
            <button className="visitAction" onClick={() => show({ id: current.id, visit: true })}>
              <FileDown />
              {t('Save a visit summary', 'I-save ang buod', 'I-save ang sumaryo')}
              <ChevronRight />
            </button>
            <CheckVisit
              key={current.id + service + current.r.revision + snap.start}
              current={current}
              service={service}
              t={t}
              board={board}
            />
            <div>
              <h3>{t('Other services', 'Ibang serbisyo', 'Ubang serbisyo')}</h3>
              {Object.keys(current.seed)
                .filter((s) => s !== service)
                .map((s) => (
                  <button
                    key={s}
                    className="option"
                    onClick={() => {
                      setService(s)
                      search('')
                      write('')
                    }}
                  >
                    {names[lang][s]}
                    <Badge level={status(current, s, snap.data[current.id][s], now)} lang={lang} />
                    <ChevronRight />
                  </button>
                ))}
            </div>
            <a target="_blank" rel="noreferrer" className="link" href={current.source}>
              {t('Contact source', 'Sanggunian', 'Tinubdan')}
              <ArrowUpRight />
            </a>
          </div>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title={info} close={close}>
          <div className="stack">
            <p className="notice">
              {warning}{' '}
              {t(
                'The demo clock starts at 10:10 AM. All reports are simulated.',
                'Simula ng demo ang 10:10 AM. Halimbawa lang ang ulat.',
                'Magsugod ang demo sa 10:10 AM. Pananglitan lang ang mga ulat.',
              )}
            </p>
            <h3>{t('1. Choose a service', '1. Pumili ng serbisyo', '1. Pili og serbisyo')}</h3>
            <p>
              {t(
                'Choose the service you need, then pick your starting area to see how far each clinic is from home.',
                'Bawat serbisyo ay may sariling ulat. Pumili ng lugar para sa distansya.',
                'Lahi ang ulat kada serbisyo. Pili og lugar para sa distansya.',
              )}
            </p>
            <h3>{t('2. Check the latest report', '2. Tingnan ang ulat', '2. Tan-awa ang ulat')}</h3>
            <div className="line">
              {[0, 1, 2].map((level) => (
                <Badge key={level} level={level} lang={lang} />
              ))}
            </div>
            <p>
              {t(
                'These labels show how busy the line is for your service. Reports expire after two hours. Look for “Doctor in” if you need to see a doctor. A schedule alone does not confirm service.',
                'Ang ulat sa pila ay para sa kumpirmadong serbisyo at may bisa nang dalawang oras. Hiwalay ang ulat sa doktor. Hindi sapat ang iskedyul.',
                'Ang ulat sa pila alang sa kumpirmadong serbisyo molungtad og duha ka oras. Lahi ang ulat sa doktor. Dili igo ang iskedyul.',
              )}
            </p>
            <h3>
              {t(
                '3. Walk-in Cutoff Check',
                '3. Suriin ang cutoff sa rehistro',
                '3. Susiha ang cutoff sa pagparehistro',
              )}
            </h3>
            <p>
              {t(
                'Try a travel time under the service tabs. Edit each trip in Details or compare two desks. Count walking and transfers. Registration may end before closing. An early arrival does not reserve a place.',
                'Ilagay ang tagal ng biyahe. Isama ang paglipat at paglalakad. Maaaring matapos ang pagpaparehistro bago magsara ang klinika. Walang reserbasyon.',
                'Ibutang ang oras sa biyahe, apil ang pagbalhin ug paglakaw. Mahimong mahuman ang pagparehistro sa dili pa mosira ang klinika. Walay reserbasyon.',
              )}
            </p>
            <h3>{t('4. Call before traveling', '4. Tumawag bago bumiyahe', '4. Tawag una sa pagbiyahe')}</h3>
            <p>
              {t(
                'Call to confirm the service. Open Details to share a visit summary with your family or save it for the trip. Pick up your queue number when you arrive.',
                'Tumawag muna. Sa pasilidad kinukuha ang numero sa pila.',
                'Tawag una. Sa pasilidad kuhaa ang numero sa pila.',
              )}
            </p>
            <button className="link" onClick={() => show('privacy')}>
              {t('Privacy & sources', 'Privacy at sanggunian', 'Privacy ug mga tinubdan')}
              <ArrowRight />
            </button>
          </div>
        </Modal>
      )}
      {modal === 'privacy' && (
        <Modal
          title={t('Privacy & sources', 'Privacy at sanggunian', 'Privacy ug mga tinubdan')}
          close={close}
        >
          <div className="stack">
            <p>
              {t(
                'No patient account needed. Searches and location stay in memory. This browser saves your bookmarks and language. Directions open Google Maps. Staff reports are stored on this computer.',
                'Walang account. Hindi iniimbak ang lokasyon o paghahanap. Nasa browser ang wika at mga naka-save na pasilidad. Sa Google Maps bubukas ang direksyon.',
                'Dili kinahanglan og account. Dili tipigan ang lokasyon ug pagpangita. Sa browser ang pinulongan ug gi-save nga mga pasilidad. Google Maps para sa direksyon.',
              )}
            </p>
            <p>
              {t(
                'Optional feedback records only a yes or no against a facility service report. A shared summary includes service and facility details.',
                'Tugon lang sa ulat ng serbisyo ang itinatala. Kasama ang serbisyo at pasilidad sa buod.',
                'Ang tubag sa ulat ra ang tipigan. Apil ang serbisyo ug pasilidad sa sumaryo.',
              )}
            </p>
            <p>{warning}</p>
            <a
              className="link"
              href="https://www.pexels.com/photo/smiling-mother-and-daughters-hugging-19524029/"
              target="_blank"
              rel="noreferrer"
            >
              Family photo · Kimy Moto, Manila · Pexels <ArrowUpRight />
            </a>
            <a className="link" href="https://www.pexels.com/photo/8376280/" target="_blank" rel="noreferrer">
              Photo · Tima Miroshnichenko · Pexels <ArrowUpRight />
            </a>
            <a
              className="link"
              href="https://www.pexels.com/photo/smiling-female-doctor-outdoors-in-davao-29088257/"
              target="_blank"
              rel="noreferrer"
            >
              Photo · Justyn Abacajan, Davao City · Pexels <ArrowUpRight />
            </a>
            <div>
              {facilities.map((f) => (
                <a className="option" key={f.id} href={f.source} rel="noreferrer" target="_blank">
                  {f.name}
                  <ArrowUpRight />
                </a>
              ))}
              <a
                className="option"
                href="https://cagayandeoro.gov.ph/index.php/news/the-city-hall/the-departments-and-offices.html?id=14"
                target="_blank"
                rel="noreferrer"
              >
                Oro Rescue
                <ArrowUpRight />
              </a>
            </div>
          </div>
        </Modal>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  )
}
function DisplayPage() {
  const board = useBoard(() => {}, true)
  return <PublicBoard board={board} />
}
createRoot(document.querySelector('#root')).render(
  new URLSearchParams(location.search).has('display') ? <DisplayPage /> : <App />,
)
