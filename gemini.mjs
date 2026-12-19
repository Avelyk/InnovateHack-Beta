import { handoffFacts } from './src/handoff.mjs'
import { MIN } from './src/model.mjs'

const instructions = `Prepare a shift handoff for registration staff using only this simulated board.
Rank every desk exactly once in the order the incoming clerk should review it. Weigh open city
checks, missing or expired reports, recent crowd changes, and registration deadlines together.
Put closed desks last. Write one short English sentence per desk (under 150 characters) explaining
what changed or deserves attention. If nothing stands out, say what to monitor. Use specific
evidence from that desk. "Available" means a short line. Current status overrides past events.
A city check is pending only if openCityCheckSince is set. A missing cutoff means unknown.
Never infer causes, wait times, capacity, future conditions or patient needs. No medical advice.
Do not repeat desk numbers, include links or use markdown. The app adds names, times and controls.`

function responseSchema(count) {
  return {
    type: 'object',
    properties: {
      order: {
        type: 'array',
        minItems: count,
        maxItems: count,
        items: {
          type: 'object',
          properties: {
            desk: { type: 'integer', minimum: 1, maximum: count },
            brief: { type: 'string' },
          },
          required: ['desk', 'brief'],
        },
      },
    },
    required: ['order'],
  }
}

function readBrief(result, rows) {
  if (result.status !== 'completed') throw Error()
  const output = result.steps.findLast((step) => step.type === 'model_output')
  const text = output.content
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('')
  const { order } = JSON.parse(text)
  if (!Array.isArray(order) || order.length !== rows.length) throw Error()
  const seen = new Set()
  return order.map(({ desk, brief }) => {
    if (
      !Number.isInteger(desk) ||
      !rows[desk - 1] ||
      seen.has(desk) ||
      typeof brief !== 'string' ||
      !brief.trim() ||
      brief.length > 220 ||
      /[\p{Cc}<>]|https?:\/\//iu.test(brief)
    )
      throw Error()
    seen.add(desk)
    return { service: rows[desk - 1].service, brief: brief.trim() }
  })
}

// Only this server-side module knows the key. No retries or alternate models.
export function createHandoffAssistant(apiKey, fetchImpl = fetch) {
  const configured = !!apiKey
  const cache = new Map()
  let nextCall = 0
  let busy = false

  async function generate(id, snapshot, now) {
    if (!configured)
      return { code: 503, error: 'Start MediQueue with a Gemini API key to generate a brief.' }
    const { version, rows } = snapshot
    const prior = cache.get(id)
    if (prior?.version === version && now - prior.at < 5 * MIN) return prior
    if (busy || Date.now() < nextCall)
      return { code: 429, error: 'Please wait a moment before generating another handoff.' }
    busy = true
    nextCall = Date.now() + 15000
    try {
      const response = await fetchImpl(
        'https://generativelanguage.googleapis.com/v1beta/interactions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
            'Api-Revision': '2026-05-20',
          },
          body: JSON.stringify({
            model: 'gemini-4-hydrogen',
            store: false,
            input: instructions + '\n' + JSON.stringify(handoffFacts(rows, now)),
            generation_config: { thinking_level: 'low', max_output_tokens: 4096 },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: responseSchema(rows.length),
            },
          }),
          signal: AbortSignal.timeout(25000),
          redirect: 'error',
        },
      )
      if (response.status === 429) {
        nextCall = Date.now() + MIN
        return {
          code: 429,
          error: 'Gemini reached its usage limit. Check the free quota in AI Studio or try later.',
        }
      }
      if ([400, 401, 403, 404].includes(response.status))
        return {
          code: 503,
          error:
            'Gemini declined the request. Check the server key and free model access in AI Studio.',
        }
      if (!response.ok) throw Error()
      const brief = { version, at: now, order: readBrief(await response.json(), rows) }
      cache.set(id, brief)
      return brief
    } catch {
      // Provider errors can contain sensitive request details. Never relay them.
      return {
        code: 502,
        error: 'Gemini couldn’t return a usable handoff. Review the desk history or try later.',
      }
    } finally {
      busy = false
    }
  }
  return { configured, generate }
}
