// The only module that talks to Supabase. No database secrets in Vite.
export function createStore(env = process.env, fetcher = fetch) {
  const url = env.SUPABASE_URL?.replace(/\/$/, '')
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY
  const board = env.MQ_BOARD_ID || 'mediqueue-demo'
  if (!url || !key || !/^https:\/\//.test(url) || !/^[a-zA-Z0-9_-]{1,64}$/.test(board))
    throw Error('Database configuration missing')
  const base = url + '/rest/v1/mediqueue_demo_state'
  const headers = { apikey: key, 'Content-Type': 'application/json' }
  // Legacy service_role JWTs need Authorization; modern secret keys use apikey.
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key
  async function call(suffix, options = {}) {
    const response = await fetcher(base + suffix, {
      ...options,
      headers: { ...headers, ...options.headers },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw Error('Database request failed: ' + response.status)
    return response.json()
  }
  return {
    async read(initial) {
      const query = '?board_id=eq.' + encodeURIComponent(board) + '&select=version,state'
      let rows = await call(query)
      if (!rows.length) {
        // A competing function may insert the row first; never overwrite it.
        await call('?on_conflict=board_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
          body: JSON.stringify({ board_id: board, version: 0, state: initial }),
        })
        rows = await call(query)
      }
      if (rows.length !== 1) throw Error('Database state unavailable')
      return rows[0]
    },
    async compareAndSet(version, state) {
      const rows = await call(
        '?board_id=eq.' + encodeURIComponent(board) + '&version=eq.' + version + '&select=version',
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ version: version + 1, state }),
        },
      )
      return rows.length === 1
    },
  }
}
