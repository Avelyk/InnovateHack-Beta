import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { seed } from '../src/model.mjs'

test(
  'Staff handoff endpoint scopes requests, rejects stale generations and never publishes',
  { timeout: 8000 },
  async (t) => {
    // This file runs in its own test process. Bind a transient local port and use only in-memory demo data.
    process.env.PORT = '0'
    process.env.CUTOFF_REHEARSAL = '1'
    process.env.GEMINI_API_KEY = 'fake-test-key'
    const started = Promise.withResolvers()
    const release = Promise.withResolvers()
    let calls = 0
    const provider = t.mock.method(globalThis, 'fetch', async () => {
      calls++
      started.resolve()
      await release.promise
      const order = Object.keys(seed().carmen).map((_, i) => ({ desk: i + 1, brief: 'Review the line.' }))
      return Response.json({
        status: 'completed',
        steps: [
          { type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ order }) }] },
        ],
      })
    })
    const { app } = await import('../server.mjs')
    provider.mock.restore()
    t.after(() => {
      release.resolve()
      app.close()
    })
    if (!app.listening) await once(app, 'listening')
    const origin = 'http://127.0.0.1:' + app.address().port
    async function api(path, cookie = '', body) {
      const res = await fetch(origin + '/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers: { origin, cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      assert.doesNotMatch(JSON.stringify(data), /fake-test-key/)
      return { data, status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] }
    }
    const staff = (await api('login', '', { id: 'carmen', pin: '2468' })).cookie
    const city = (await api('city/login', '', { pin: '7310' })).cookie
    const snap = (await api('status', staff)).data
    assert.equal(snap.handoff.configured, true)
    assert.equal((await api('status')).data.handoff, undefined)
    assert.equal((await api('display', staff)).data.handoff, undefined)
    assert.equal((await api('status', city)).data.handoff, undefined)
    const input = { id: 'carmen', start: snap.start, version: snap.handoff.version }
    assert.equal((await api('handoff', '', input)).status, 403)
    assert.equal((await api('handoff', city, input)).status, 403)
    assert.equal((await api('handoff', staff, { ...input, id: 'borja' })).status, 403)
    assert.equal((await api('handoff', staff, { ...input, message: 'forbidden' })).status, 400)
    assert.equal((await api('handoff', staff, { ...input, version: 'old' })).status, 409)
    assert.equal(calls, 0)
    const generating = api('handoff', staff, input)
    await started.promise
    const update = await api('update', staff, {
      id: 'carmen',
      start: snap.start,
      service: 'general',
      revision: 0,
      patch: { crowd: 2 },
    })
    assert.equal(update.status, 200)
    release.resolve()
    assert.equal((await generating).status, 409)
    assert.equal(calls, 1)
    const after = (await api('status', staff)).data
    assert.equal(after.handoff.rows[0].events[0].label, 'Available → Very busy')
    assert.deepEqual(after.data, update.data.data)
    assert.equal((await api('status', city)).data.ops.log.length, 1)
  },
)
