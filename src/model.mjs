export const centers =
  'https://www.philhealth.gov.ph/partners/providers/facilities/accredited/MCP_01312026.pdf#page=78'
export const facilities = [
  {
    id: 'carmen',
    name: 'Carmen Health Center',
    area: 'Carmen',
    address: 'Mabolo St., Carmen',
    point: [8.475, 124.634],
    phone: '0917 548 5994',
    source: centers,
    seed: { general: 0, vaccine: 1, prenatal: 0, dental: 1, refill: 0, certificate: 0 },
  },
  {
    id: 'borja',
    name: 'J.R. Borja General Hospital',
    area: 'Carmen',
    address: 'J.V. Seriña St., Carmen',
    point: [8.4731, 124.629],
    phone: '(088) 855 0635',
    source: 'https://jrbgh.cagayandeoro.gov.ph/index.php/contact-us',
    hospital: true,
    er: true,
    erPhone: '(088) 880 1070',
    seed: { general: 0, peds: 2, prenatal: 1, vaccine: 1, dental: 0, refill: 1, lab: 0, certificate: 1 },
  },
  {
    id: 'lapasan',
    name: 'Lapasan Health Center',
    area: 'Lapasan',
    address: 'San Juan 1, Lapasan',
    point: [8.488, 124.666],
    phone: '0917 153 7298',
    source: centers,
    seed: { general: 1, vaccine: 0, prenatal: 4, dental: 0, refill: 1, certificate: 4 },
  },
  {
    id: 'nmmc',
    name: 'Northern Mindanao Medical Center',
    area: 'Capitol',
    address: 'Capitol Compound',
    point: [8.4863, 124.6489],
    phone: '(088) 856 5490',
    source: 'https://nmmc.doh.gov.ph/contact-us/',
    hospital: true,
    er: true,
    seed: { general: 2, peds: 1, prenatal: 0, vaccine: 1, dental: 2, refill: 0, lab: 1, certificate: 0 },
  },
  {
    id: 'kauswagan',
    name: 'NHA-Kauswagan Health Center',
    area: 'Kauswagan',
    address: 'NHA, Kauswagan',
    point: [8.4998, 124.6355],
    phone: '0917 717 0417',
    source: centers,
    seed: { general: 4, vaccine: 2, prenatal: 3 },
  },
  {
    id: 'reyna',
    name: 'Maria Reyna–Xavier University Hospital',
    area: 'Pinikitan',
    address: 'Hayes St., Pinikitan',
    point: [8.4751, 124.658],
    phone: '(088) 881 0548',
    source: 'https://mrxuh.com.ph/contact-us/',
    hospital: true,
    private: true,
    seed: { general: 5, peds: 0, prenatal: 2 },
  },
]
export const erHospitals = facilities.filter((f) => f.er)
export const places = {
  'Cagayan de Oro': [8.4765, 124.645],
  Carmen: [8.473, 124.631],
  Kauswagan: [8.501, 124.637],
  Lapasan: [8.488, 124.67],
  Nazareth: [8.467, 124.647],
  Macasandig: [8.454, 124.648],
  Bulua: [8.506, 124.61],
  Gusa: [8.48, 124.69],
  Balulang: [8.44, 124.626],
}
export const services = {
  general: 'General Consultation',
  vaccine: 'Child Vaccination',
  prenatal: 'Prenatal Care',
  peds: 'Pediatrics',
  dental: 'Dental',
  refill: 'Medicine Refill',
  lab: 'Lab Tests',
  certificate: 'Medical Certificate',
}
export const needsDoctor = (s) => !['vaccine', 'refill', 'lab'].includes(s)
export const labels = [
  'Available',
  'Busy',
  'Very busy',
  'Crowd unknown',
  'Unconfirmed',
  'Unavailable',
  'Closed',
]
export const MIN = 60000
export const START = 610 * MIN
export const clock = (n) =>
  new Date(n).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
export const closeTime = (f, s) => (s === 'vaccine' ? 15 : f.hospital ? 18 : 17) * 60 * MIN
export const distance = ([lat, lng], [x, y]) => Math.hypot((lat - x) * 111, (lng - y) * 110)
export function seed(previous = {}) {
  const data = {}
  facilities.forEach((f, i) => {
    data[f.id] = {}
    for (const [s, k] of Object.entries(f.seed)) {
      const age = [4, 9, 12, 7, 30, 18][i]
      // Illustrative last registration times, independent of service hours.
      const cutoff = {
        general: { carmen: 660, borja: 720, nmmc: 810 },
        vaccine: { carmen: 720, lapasan: 690 },
        prenatal: { carmen: 735, borja: 660 },
        peds: { nmmc: 675, reyna: 780 },
        dental: { carmen: 690, borja: 765, lapasan: 720, nmmc: 780 },
        refill: { carmen: 900, borja: 930, lapasan: 840, nmmc: 900 },
        lab: { borja: 690, nmmc: 720 },
        certificate: { carmen: 840, borja: 870, nmmc: 900 },
      }[s]?.[f.id]
      data[f.id][s] = previous[f.id]?.[s] ?? {
        cutoff: cutoff ? cutoff * MIN : null,
        cutoffAt: cutoff ? START - age * MIN : null,
        state: k === 5 ? 'off' : k === 4 ? 'pending' : 'on',
        doctor: k < 4 && needsDoctor(s),
        crowd: k < 3 ? k : null,
        crowdAt: k < 3 ? START - age * MIN : null,
        confirmedAt: k < 4 ? (490 + i * 8) * MIN : null,
        updatedAt: k === 4 ? null : START - age * MIN,
        notes:
          k === 5
            ? ['Daily limit reached.', 'Puno na ang mga slot ngayon.', 'Puno na ang mga slot karon.']
            : ['', '', ''],
        revision: 0,
      }
    }
  })
  return data
}
export function status(f, s, r, now) {
  if (now >= closeTime(f, s)) return 6
  if (r.state === 'pending') return 4
  if (r.state === 'off' || (r.cutoff != null && now >= r.cutoff)) return 5
  return r.crowd != null && now - r.crowdAt < 120 * MIN ? r.crowd : 3
}
export function applyUpdate(r, patch, at) {
  if (
    !patch ||
    typeof patch !== 'object' ||
    Array.isArray(patch) ||
    !Object.keys(patch).length ||
    Object.keys(patch).some((k) => !['state', 'doctor', 'notes', 'crowd', 'cutoff'].includes(k))
  )
    throw Error('Invalid fields')
  const next = { ...r, ...patch, updatedAt: at, revision: r.revision + 1 }
  if ('cutoff' in patch) {
    if (
      next.state !== 'on' ||
      (patch.cutoff !== null &&
        (!Number.isSafeInteger(patch.cutoff) ||
          patch.cutoff % MIN !== 0 ||
          patch.cutoff <= at ||
          patch.cutoff > 18 * 60 * MIN))
    )
      throw Error('Check the registration cutoff')
    next.cutoffAt = patch.cutoff === null ? null : at
  }
  if (
    !['on', 'off'].includes(next.state) ||
    typeof next.doctor !== 'boolean' ||
    ![0, 1, 2, null].includes(next.crowd) ||
    !Array.isArray(next.notes) ||
    next.notes.length !== 3 ||
    next.notes.some((t) => typeof t !== 'string' || t.length > 140)
  )
    throw Error('Check the status and note length')
  if (next.state === 'off') {
    if (patch.doctor || patch.crowd != null) throw Error('Confirm the service first')
    return {
      ...next,
      crowd: null,
      doctor: false,
      crowdAt: null,
      confirmedAt: null,
      cutoff: null,
      cutoffAt: null,
    }
  }
  if (r.state !== 'on' || patch.state === 'on') next.confirmedAt = at
  if ('crowd' in patch) next.crowdAt = patch.crowd === null ? null : at
  if (r.state !== next.state && !patch.notes) next.notes = ['', '', '']
  return next
}
export const urgent = (q) =>
  /emerg|emrgen|urgent|\b(er|911|arrest|stroke|seizure|unconscious|overdose|suicid\w*|kombulsyon|convuls\w*|nalu[mn]os|nalulunod|nakuyapan|nahimatay|aksidente|accident|bleeding|dugo|suka.*dugo|dumudugo|nagdugo|pagdurugo|poison\w*|nalason|nasunog|chok\w*|sakal|nabulunan|drowning)\b|breath|breat[h]?e|hinga|ginhaw|dughan|dibdib|chest|heart attack|wala(?:y|ng)? (?:malay|panimuot)|hindi makagising|di na makagising|cant breathe|cannot breathe|walang pulso|atake sa puso|giatake|mild stroke|seizur|emegency|emergncy|pagkawala ng malay|di magmata|hindi magising|passed out|faint|unresponsive|severe|grabe|matindi|sakit kaayo|self.harm|kill myself/i.test(
    q,
  )
export function match(q) {
  if (urgent(q)) return 'urgent'
  if (/dental|dentist|tooth|teeth|ngipin|ngipon|pabunot/i.test(q)) return 'dental'
  if (/refill|prescription|reseta|\b(gamot|tambal|medicines?|medications?)\b/i.test(q)) return 'refill'
  if (/\b(labs?|laboratory|cbc|urinalysis|blood test|blood work|stool test)\b/i.test(q)) return 'lab'
  if (/med(?:ical)?[ .-]*cert|sertipiko|sertipikat/i.test(q)) return 'certificate'
  if (
    /fever|cough|rash|sakit|hilanat|lagnat|ubo|pain|sipon|dizzy|headache|nausea|vomit|suka|kalibanga|pantal/i.test(
      q,
    )
  )
    return 'general'
  if (/vacc|bakuna|bakon|immun|turok|pabak|vaksin/i.test(q)) return 'vaccine'
  if (/prenat|pre.nat|buntis|mabdos|pregnan|nagbusong|antenatal/i.test(q)) return 'prenatal'
  if (/pedia|paed|peds|bata|bebe|baby|child|kid|sanggol/i.test(q)) return 'peds'
  if (/check.?up|consult|konsul|doktor|doctor|general|patingin|magpa.?tan.aw|pa.?tan.aw/i.test(q))
    return 'general'
  return null
}
export function draft(q, service) {
  const inferred = match(q)
  const s =
    inferred in services && !(inferred === 'general' && !/general|consult|konsul|check.?up/i.test(q))
      ? inferred
      : service
  const absent =
    /wala (si |ang |y |ning )?(doc|dok)|walay (dok|doc)|no doctor|doctor (?:is )?(out|away|absent|not in)|absent|walang (dok|doc)/i.test(
      q,
    )
  const full = /full|limit reached|cut.?off|puno|no (more )?slots|hurot/i.test(q)
  const closed =
    /closed|sarado|sirado|cancel|cancelled|kansela|not available|unavailable|walay serbisyo/i.test(q)
  const limited = /limited|gamay (?:ang )?suplay|kaunti (?:ang )?suplay/i.test(q)
  const off = absent || full || closed
  const doctor = !off && /(doctor|doktor|doc) (is )?in|naa si|nandito|dumating|niabot/i.test(q)
  const crowd = off
    ? null
    : /very busy|grabe|daghan kaayo|sobrang dami|matao masyado|packed/i.test(q)
      ? 2
      : /busy|daghan|marami|matao|tao kaayo/i.test(q)
        ? 1
        : /available|quiet|short line|gamay ra|konti|kaunti ang|mingaw/i.test(q)
          ? 0
          : null
  const notes = absent
    ? ['Doctor unavailable today.', 'Walang doktor ngayon.', 'Walay doktor karon.']
    : full
      ? ['Daily limit reached.', 'Puno na ang mga slot ngayon.', 'Puno na ang mga slot karon.']
      : closed
        ? ['Service unavailable today.', 'Walang serbisyo ngayon.', 'Walay serbisyo karon.']
        : limited
          ? [
              'Limited supply. Call first.',
              'Kaunti ang suplay. Tumawag muna.',
              'Gamay ang suplay. Tawag una.',
            ]
          : doctor
            ? ['Doctor in today.', 'May doktor ngayon.', 'Naa ang doktor karon.']
            : ['', '', '']
  const recognized = off || doctor || crowd !== null || limited || /open|bukas na|abli/i.test(q)
  return { service: s, state: off ? 'off' : recognized ? 'on' : '', doctor, crowd, notes }
}
