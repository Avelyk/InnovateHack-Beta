import { emptyOperations, summarize, requestCheck, feedback, recordChange } from './src/operations.mjs'
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync, renameSync, statSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { facilities, seed, applyUpdate, closeTime, START, MIN } from './src/model.mjs'
import { handoffSnapshot } from './src/handoff.mjs'
import { createHandoffAssistant } from './gemini.mjs'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const port = Number(process.env.PORT || 4322)
const assistant = createHandoffAssistant(process.env.GEMINI_API_KEY?.trim())
// The pitch launcher runs in memory and never reads or resets the regular demo.
const rehearsal = process.env.CUTOFF_REHEARSAL === '1'
const file = 'demo-state.json'
const root = resolve('dist')
const sessions = new Map(),
  attempts = []
const day = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
const fresh = () => ({ date: day(), start: Date.now(), data: seed(), ops: emptyOperations() })
let db = !rehearsal && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fresh()
db.ops ??= emptyOperations()
// An untouched older sample board has no registration times. Preserve any
// board with staff edits, visitor responses or city activity.
if (
  !('cutoff' in db.data.carmen.general) &&
  Object.values(db.data).every((desk) => Object.values(desk).every((r) => r.revision === 0)) &&
  !db.ops.log.length &&
  !db.ops.requests.length &&
  !Object.keys(db.ops.feedback).length
)
  db = fresh()
// Fill newly added desks without replacing saved staff reports.
db.data = seed(db.data)
const votes = new Map()
const save = () => {
  if (rehearsal) return
  writeFileSync(file + '.tmp', JSON.stringify(db))
  renameSync(file + '.tmp', file)
}
function commit(next) {
  const prior = db
  db = next
  try {
    save()
  } catch (error) {
    db = prior
    throw error
  }
  broadcast()
}
const now = () => START + Date.now() - db.start
const streams = new Set()
const broadcast = () => streams.forEach((res) => res.write('data: refresh\n\n'))
function tick() {
  if (day() !== db.date) {
    commit(fresh())
    votes.clear()
  }
}
setInterval(() => {
  tick()
  streams.forEach((res) => res.write(': pulse\n\n'))
}, 20000).unref()
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
export const app = createServer(async (req, res) => {
  const send = (code, info) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(info))
  }
  try {
    const localPort = app.address().port
    if (!['127.0.0.1:' + localPort, 'localhost:' + localPort].includes(req.headers.host))
      return send(403, { error: 'Local connections only' })
    const path = new URL(req.url, 'http://localhost').pathname
    if (!path.startsWith('/api/')) {
      const name = resolve(root, '.' + (path === '/' ? '/index.html' : path))
      if (!name.startsWith(root + sep) || !existsSync(name) || !statSync(name).isFile())
        return send(404, { error: 'File missing. Run npm run build first.' })
      res.writeHead(200, {
        'Content-Type': types[extname(name)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'",
      })
      return res.end(readFileSync(name))
    }
    tick()
    const token = req.headers.cookie?.match(/(?:^|; )mq=([a-f0-9]+)/)?.[1]
    const user = sessions.get(token)
    const staff = user?.expires > Date.now() && user.id !== 'city' ? user.id : null

    const cityKey = req.headers.cookie?.match(/(?:^|; )mq_city=([a-f0-9]+)/)?.[1]
    const city = sessions.get(cityKey)
    const cityAccess = city?.id === 'city' && city.expires > Date.now()
    const desk = staff && staff !== 'city' ? staff : null
    const snapshot = () => {
      const stamp = now()
      send(200, {
        data: db.data,
        start: db.start,
        date: db.date,
        now: stamp,
        staff: desk,
        handoff: desk ? { ...handoffSnapshot(db, desk, stamp), configured: assistant.configured } : undefined,
        tasks: desk ? db.ops.requests.filter((r) => r.id === desk && !r.resolved) : [],
        ops: cityAccess ? db.ops : null,
      })
    }

    if (path === '/api/display' && req.method === 'GET')
      return send(200, { data: db.data, start: db.start, date: db.date, now: now() })
    if (path === '/api/status' && req.method === 'GET') return snapshot()
    if (path === '/api/events' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
      res.write('retry: 3000\n\n')
      streams.add(res)
      res.on('close', () => streams.delete(res))
      return
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + req.headers.host ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(403, { error: 'Invalid request' })
    let body = ''
    req.setEncoding('utf8')
    for await (const piece of req) {
      body += piece
      if (body.length > 5000) return send(413, { error: 'Update too large' })
    }
    const input = JSON.parse(body)
    const isCity = path.startsWith('/api/city/')
    const cookie = (value, duration) =>
      res.setHeader(
        'Set-Cookie',
        (isCity ? 'mq_city=' : 'mq=') +
          value +
          '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
          duration,
      )
    if (path === '/api/login' || path === '/api/city/login') {
      while (attempts.length && attempts[0] < Date.now() - MIN) attempts.shift()
      if (attempts.length >= 8) return send(429, { error: 'Please retry in one minute.' })
      if (
        isCity
          ? input.pin !== '7310'
          : !facilities.some((f) => f.id === input.id) || input.pin !== '2468'
      ) {
        attempts.push(Date.now())
        return send(401, { error: 'Incorrect demo PIN.' })
      }
      const key = randomBytes(32).toString('hex')
      sessions.delete(isCity ? cityKey : token)
      sessions.set(key, { id: isCity ? 'city' : input.id, expires: Date.now() + 480 * MIN })
      cookie(key, 28800)
      return send(200, { ok: true })
    }
    if (path === '/api/logout' || path === '/api/city/logout') {
      sessions.delete(isCity ? cityKey : token)
      cookie('', 0)
      return send(200, { ok: true })
    }

    if (isCity && !cityAccess) return send(403, { error: 'Sign in to the city dashboard.' })
    if (path !== '/api/feedback' && !isCity && (!desk || input.id !== desk))
      return send(403, { error: 'Sign in to this facility again.' })
    if (input.start !== db.start)
      return send(409, { error: 'The demo day changed. Refresh and try again.' })
    if (path === '/api/city/reset') {
      commit(fresh())
      votes.clear()
      return snapshot()
    }
    const stamp = now()
    if (path === '/api/handoff') {
      if (Object.keys(input).some((k) => !['id', 'start', 'version'].includes(k)))
        return send(400, { error: 'Invalid handoff fields.' })
      const current = handoffSnapshot(db, desk, stamp)
      const changed = () => send(409, { error: 'The board changed. Review the latest reports and try again.' })
      if (input.version !== current.version) return changed()
      const result = await assistant.generate(desk, current, stamp)
      if (sessions.get(token) !== user || user.expires <= Date.now())
        return send(403, { error: 'Sign in to this facility again.' })
      if (day() !== db.date || handoffSnapshot(db, desk, now()).version !== current.version)
        return changed()
      return send(result.code ?? 200, result)
    }
    const working = structuredClone(db)
    const row = summarize(working.data, working.ops, stamp).find(
      (r) => r.id === input.id && r.service === input.service,
    )
    if (!row) return send(400, { error: 'Unknown facility service' })
    const { facility: f, report: current } = row
    if (current.revision !== input.revision)
      return send(409, { error: 'Status changed. Review the latest update and try again.' })
    if (path === '/api/feedback') {
      if (Object.keys(input).some((k) => !['id', 'service', 'revision', 'start', 'answer'].includes(k)))
        return send(400, { error: 'Invalid feedback fields.' })
      // Bound bursts without recording any visitor identifier.
      const key = row.key + '/' + current.revision
      const recent = (votes.get(key) || []).filter((t) => stamp - t < MIN)
      if (recent.length >= 12)
        return send(429, { error: 'Please wait a minute before responding again.' })
      feedback(working.ops, row, input.answer, stamp)
      commit(working)
      votes.set(key, [...recent, stamp])
      return send(200, { ok: true })
    }
    if (path === '/api/city/request') {
      requestCheck(working.ops, row, stamp)
      commit(working)
      return snapshot()
    }
    if (path !== '/api/update') return send(400, { error: 'Unknown action' })
    const at = input.at ?? stamp
    if (
      !Number.isFinite(at) ||
      at > stamp ||
      at < START ||
      at < (current.updatedAt || 0) ||
      stamp >= closeTime(f, input.service)
    )
      return send(409, { error: 'The update is out of date or the service has closed.' })
    const next = applyUpdate(current, input.patch, at)
    if (
      input.patch.cutoff != null &&
      (input.patch.cutoff > closeTime(f, input.service) || input.patch.cutoff <= stamp)
    )
      return send(409, { error: 'Choose a future cutoff within service hours.' })
    working.data[desk][input.service] = next
    if (input.verify && (!row.request || at < row.request.at))
      return send(409, { error: 'Review the latest verification request.' })
    recordChange(working.ops, row, next, input.patch, at)
    commit(working)
    snapshot()
  } catch (e) {
    send(400, {
      error: e instanceof SyntaxError ? 'Invalid JSON' : e.code ? 'Cannot save changes.' : e.message,
    })
  }
}).listen(port, '127.0.0.1', () => console.log('MediQueue is running at http://127.0.0.1:' + app.address().port))
