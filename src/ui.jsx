import React, { useRef, useEffect } from 'react'
import {
  Stethoscope,
  Syringe,
  HandHeart,
  Baby,
  Pill,
  TestTubeDiagonal,
  FileCheck2,
  createLucideIcon,
  X,
  Phone,
  Navigation,
} from 'lucide-react'
import { labels, services, MIN } from './model.mjs'
const Tooth = createLucideIcon('Tooth', [
  [
    'path',
    {
      d: 'M12 4C9 2 4 2 4 8c0 2 1.6 4 2 7 .5 4 1.6 6 3 6 1.8 0 1-7 3-7s1.2 7 3 7c1.4 0 2.5-2 3-6 .4-3 2-5 2-7 0-6-5-6-8-4l2 1',
      key: 'tooth',
    },
  ],
])
export const icons = {
  general: Stethoscope,
  vaccine: Syringe,
  prenatal: HandHeart,
  peds: Baby,
  dental: Tooth,
  refill: Pill,
  lab: TestTubeDiagonal,
  certificate: FileCheck2,
}
export const langs = ['English', 'Filipino', 'Bisaya']
export const names = [
  services,
  {
    general: 'Konsultasyon',
    vaccine: 'Bakuna sa Bata',
    prenatal: 'Check-up sa Buntis',
    peds: 'Pediatrics',
    dental: 'Dental',
    refill: 'Refill ng Gamot',
    lab: 'Pagsusuri sa Lab',
    certificate: 'Sertipikong Medikal',
  },
  {
    general: 'Konsultasyon',
    vaccine: 'Bakuna sa Bata',
    prenatal: 'Check-up sa Mabdos',
    peds: 'Pediatrics',
    dental: 'Dental',
    refill: 'Refill sa Tambal',
    lab: 'Test sa Lab',
    certificate: 'Medikal nga Sertipiko',
  },
]
export const words = [
  labels,
  [
    'Maluwag',
    'Matao',
    'Napakaraming tao',
    'Walang ulat sa pila',
    'Di pa kumpirmado',
    'Wala ngayon',
    'Sarado',
  ],
  [
    'Gamay ra',
    'Daghan',
    'Daghan kaayo',
    'Walay balita sa pila',
    'Wala pa makumpirma',
    'Wala karon',
    'Sirado',
  ],
]
export function Badge({ level, lang = 0, trip = false }) {
  return (
    <span className={'badge b' + level}>
      <i />
      {trip && level === 0 ? ['Short line', 'Maikling pila', 'Mubo nga pila'][lang] : words[lang][level]}
    </span>
  )
}
export function age(at, now, lang) {
  const m = Math.max(0, Math.floor((now - at) / MIN))
  if (m < 1) return ['Just now', 'Ngayon lang', 'Karon lang'][lang]
  const num = m < 60 ? m : Math.floor(m / 60)
  return [
    num + (m < 60 ? ' min' : ' hr') + ' ago',
    num + (m < 60 ? ' min' : ' oras') + ' ang nakalipas',
    num + (m < 60 ? ' min' : ' oras') + ' ang milabay',
  ][lang]
}
export function Modal({ title, children, close, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      d.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="dialogBody">
        <div className="dialogHead">
          <h2 id="dialog-title">{title}</h2>
          <button className="iconBtn" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Directions({ f, t, full }) {
  return (
    <a
      className={'btn ' + (full ? 'primary' : '')}
      target="_blank"
      rel="noreferrer"
      href={
        'https://www.google.com/maps/dir/?api=1&destination=' +
        encodeURIComponent(f.name + ', ' + f.address + ', Cagayan de Oro, Philippines')
      }
    >
      <Navigation size={16} />
      {t('Directions', 'Direksyon', 'Direksyon')}
    </a>
  )
}
export function Call({ f, t, full, phone = f.phone, label }) {
  return (
    <a className="btn" href={'tel:+63' + phone.replace(/\D/g, '').slice(1)}>
      <Phone size={16} />
      {label && label + ' · '}
      {full ? phone : t('Call', 'Tawag', 'Tawag')}
    </a>
  )
}
