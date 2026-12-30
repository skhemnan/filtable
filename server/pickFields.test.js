import { describe, expect, it, vi } from 'vitest'
import { allowRequest, handlePickFields, isConfigured } from './pickFields.js'

const post = (body, ip = crypto.randomUUID()) =>
  new Request('http://localhost/api/pick-fields', {
    method: 'POST',
    headers: { 'x-nf-client-connection-ip': ip },
    body: JSON.stringify(body),
  })

const fakeClient = (reply, stop_reason = 'end_turn') => {
  const parse = vi.fn(async () => ({ stop_reason, parsed_output: reply }))
  return { client: { beta: { messages: { parse } } }, parse }
}

describe('handlePickFields', () => {
  it('says AI picking is off when no key is set', async () => {
    const response = await handlePickFields(post({ prompt: 'x', fields: ['a'] }), { env: {} })
    expect(response.status).toBe(501)
    expect(isConfigured({ ANTHROPIC_API_KEY: 'k' })).toBe(true)
  })

  it('sends only field names and keeps only fields that exist', async () => {
    const { client, parse } = fakeClient({
      columns: [
        { field: 'id', label: 'Order ID' },
        { field: 'customer.email', label: 'Customer email' },
        { field: 'made_up', label: 'Nope' },
        { field: 'id', label: 'Dup' },
      ],
      note: '',
    })
    const response = await handlePickFields(post({ prompt: 'order id and email', fields: ['id', 'customer.email', 'total'] }), { client })
    const body = await response.json()
    expect(body.columns).toEqual([
      { field: 'id', label: 'Order ID' },
      { field: 'customer.email', label: 'Customer email' },
    ])
    expect(body.note).toContain('Ignored 2')
    const sent = parse.mock.calls[0][0]
    expect(sent.model).toBe('claude-opus-5-6')
    expect(sent.fallbacks).toBe('default')
    expect(sent.messages[0].content).toContain('customer.email')
  })

  it('reports a refusal and an unusable answer', async () => {
    expect((await handlePickFields(post({ prompt: 'x', fields: ['a'] }), fakeClient(null, 'refusal'))).status).toBe(422)
    expect((await handlePickFields(post({ prompt: 'x', fields: ['a'] }), fakeClient(null, 'max_tokens'))).status).toBe(502)
  })

  it('validates input', async () => {
    const { client } = fakeClient({ columns: [], note: '' })
    expect((await handlePickFields(post({ prompt: '', fields: ['a'] }), { client })).status).toBe(400)
    expect((await handlePickFields(post({ prompt: 'x'.repeat(501), fields: ['a'] }), { client })).status).toBe(400)
    expect((await handlePickFields(post({ prompt: 'x', fields: [] }), { client })).status).toBe(400)
  })
})

describe('allowRequest', () => {
  it('allows 10 a minute per address', () => {
    const now = 1_000_000
    for (let i = 0; i < 10; i++) expect(allowRequest('1.2.3.4', now)).toBe(true)
    expect(allowRequest('1.2.3.4', now)).toBe(false)
    expect(allowRequest('1.2.3.4', now + 61_000)).toBe(true)
  })
})

describe('with the real Anthropic SDK and a stubbed network', () => {
  it('builds a valid request and reads the structured reply', async () => {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    let sent
    const client = new Anthropic({
      apiKey: 'test-key',
      maxRetries: 0,
      fetch: async (url, init) => {
        sent = { url: String(url), headers: new Headers(init.headers), body: JSON.parse(init.body) }
        return new Response(
          JSON.stringify({
            id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-6',
            content: [{ type: 'text', text: JSON.stringify({ columns: [{ field: 'total', label: 'Total' }], note: '' }) }],
            stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      },
    })
    const response = await handlePickFields(post({ prompt: 'the total', fields: ['id', 'total'] }), { client })
    expect(await response.json()).toEqual({ columns: [{ field: 'total', label: 'Total' }], note: '' })
    expect(sent.url).toContain('/v1/messages')
    expect(sent.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01')
    expect(sent.body.output_config.format.type).toBe('json_schema')
    expect(sent.body.output_config.effort).toBe('low')
    expect(sent.body.fallbacks).toBe('default')
  })
})
