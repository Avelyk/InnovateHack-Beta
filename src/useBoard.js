import { useEffect, useRef, useState } from 'react'
import { applyUpdate, MIN } from './model.mjs'

export async function request(path, body) {
  const r = await fetch(
    '/api/' + path,
    body
      ? { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }
      : {},
  )
  const result = await r.json()
  if (!r.ok) throw Object.assign(Error(result.error), { code: r.status })
  return result
}

export function useBoard(notify, publicOnly = false) {
  const [snap, setSnap] = useState(null)
  const [online, setOnline] = useState(true)
  const [time, setTime] = useState(Date.now())
  const [pending, setPending] = useState(() =>
    publicOnly ? [] : JSON.parse(localStorage.getItem('pending') || '[]'),
  )
  const queue = useRef(pending)
  const busy = useRef(false)
  function persist(items) {
    queue.current = items
    localStorage.setItem('pending', JSON.stringify(items))
    setPending(items)
  }
  function accept(snapshot) {
    setOnline(true)
    setSnap({ ...snapshot, received: Date.now() })
  }
  async function refresh() {
    try {
      accept(await request(publicOnly ? 'display' : 'status'))
    } catch {
      setOnline(false)
    }
  }
  async function flush() {
    if (busy.current || !queue.current.length) return
    busy.current = true
    try {
      while (queue.current.length) {
        const first = queue.current[0]
        try {
          accept(await request('update', first))
          persist(queue.current.slice(1))
          notify('Published to the demo board')
        } catch (error) {
          if (!error.code) {
            setOnline(false)
            notify('Saved locally. Will retry when connected.')
            break
          }
          if (error.code === 403) {
            await refresh()
            break
          }
          persist(queue.current.filter((x) => x.id !== first.id || x.service !== first.service))
          notify(error.message)
          await refresh()
        }
      }
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    refresh()
    const isLocal = ['localhost', '127.0.0.1']
  .includes(window.location.hostname)

const events = isLocal
  ? new EventSource('/api/events')
  : null

if (events) {
  events.onmessage = refresh
  events.onopen = refresh
  events.onerror = () => setOnline(false)
}
    const timer = setInterval(() => {
      setTime(Date.now())
    }, 5000)
    const polling = setInterval(refresh, MIN / 2)
    window.addEventListener('online', refresh)
    return () => {
      events?.close()
      clearInterval(timer)
      clearInterval(polling)
      window.removeEventListener('online', refresh)
    }
  }, [])
  useEffect(() => {
    if (snap?.staff && online && queue.current[0]?.id === snap.staff) flush()
  }, [snap, online])
  const now = snap ? snap.now + Math.max(0, time - snap.received) : 0
  const local = { ...snap?.data?.[snap?.staff] }
  for (const item of pending) {
    if (
      item.id === snap?.staff &&
      item.start === snap.start &&
      local[item.service]?.revision === item.revision
    ) {
      local[item.service] = applyUpdate(local[item.service], item.patch, item.at || now)
    }
  }
  function publish(service, patch, revision = local[service].revision, verify = false) {
    const at = snap.now + Math.max(0, Date.now() - snap.received - 250)
    const change = { start: snap.start, id: snap.staff, service, revision, patch, at, verify }
    persist([...queue.current, change])
    if (online) flush()
    else notify('Saved locally. Will retry when connected.')
  }
  return { snap, online, now, refresh, publish, local, pending, discard: () => persist([]) }
}
