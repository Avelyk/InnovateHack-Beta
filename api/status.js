import { seed, START } from '../src/model.mjs'

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'GET') {
    return res.status(405).json({
      error: 'Method not allowed'
    })
  }

  const date = new Date(Date.now() + 8 * 3600000)
    .toISOString()
    .slice(0, 10)

  const start = Date.parse(date + 'T00:00:00+08:00')

  return res.status(200).json({
    data: seed(),
    start,
    date,
    now: START,
    staff: null,
    tasks: [],
    ops: null
  })
}