import { execFile } from 'node:child_process'

import { once } from 'node:events'
import { app } from './server.mjs'
if (!app.listening) await once(app, 'listening')
// The server already captured its credential. Don't pass it to the browser launcher.
delete process.env.GEMINI_API_KEY
execFile('explorer.exe', [
  'http://127.0.0.1:' +
    app.address().port +
    '/' +
    (process.env.STAFF_LAUNCH === '1' ? '?staff' : process.env.CUTOFF_REHEARSAL === '1' ? '?cutoff' : ''),
])
