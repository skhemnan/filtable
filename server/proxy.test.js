import { describe, expect, it, vi } from 'vitest'
import { checkTarget, isBlockedAddress } from './network.js'
import { handleFetch } from './proxy.js'

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }]
const post = body =>
  new Request('http://localhost/api/fetch', { method: 'POST', body: JSON.stringify(body) })

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '100.64.0.1',
    '0.0.0.0', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1',
    '64:ff9b::a9fe:a9fe', '2002:c0a8:0101::1', 'not-an-ip',
  ])('blocks %s', address => expect(isBlockedAddress(address)).toBe(true))

  it.each(['93.184.216.34', '8.8.8.8', '2606:4700:4700::1111'])('allows %s', address =>
    expect(isBlockedAddress(address)).toBe(false)
  )
})

describe('checkTarget', () => {
  it('rejects non-http schemes, credentials in the URL and local names', async () => {
    await expect(checkTarget('file:///etc/passwd', publicLookup)).rejects.toMatchObject({ code: 'invalid_url' })
    await expect(checkTarget('https://user:pw@example.com', publicLookup)).rejects.toMatchObject({ code: 'invalid_url' })
    await expect(checkTarget('http://localhost:3000', publicLookup)).rejects.toMatchObject({ code: 'blocked_address' })
    await expect(checkTarget('http://[::1]/', publicLookup)).rejects.toMatchObject({ code: 'blocked_address' })
    await expect(checkTarget('http://2130706433/', publicLookup)).rejects.toMatchObject({ code: 'blocked_address' })
  })

  it('explains a host name that does not exist', async () => {
    const missing = async () => {
      throw Object.assign(new Error('nope'), { code: 'ENOTFOUND' })
    }
    await expect(checkTarget('https://no-such-host.example', missing)).rejects.toMatchObject({ code: 'dns', status: 502 })
  })

  it('rejects a public name that resolves to a private address', async () => {
    const sneaky = async () => [{ address: '93.184.216.34' }, { address: '10.0.0.5' }]
    await expect(checkTarget('https://example.com', sneaky)).rejects.toMatchObject({ code: 'blocked_address' })
  })
})

describe('handleFetch', () => {
  it('passes auth headers through and returns status, headers and body', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response('{"data":[1]}', {
        status: 200,
        headers: { 'content-type': 'application/json', link: '<https://api.example.com/x?page=2>; rel="next"', 'set-cookie': 'a=b' },
      })
    )
    const response = await handleFetch(
      post({ url: 'https://api.example.com/x', headers: { Authorization: 'Bearer abc', Cookie: 'no', Host: 'evil' } }),
      { lookup: publicLookup, fetchImpl }
    )
    const sent = fetchImpl.mock.calls[0][1].headers
    expect(sent.Authorization).toBe('Bearer abc')
    expect(sent.Cookie).toBeUndefined()
    expect(sent.Host).toBeUndefined()
    const out = await response.json()
    expect(out.status).toBe(200)
    expect(out.body).toBe('{"data":[1]}')
    expect(out.headers.link).toContain('page=2')
    expect(out.headers['set-cookie']).toBeUndefined()
  })

  it('returns the API status instead of failing when the API answers 401', async () => {
    const fetchImpl = async () => new Response('{"message":"Bad credentials"}', { status: 401, statusText: 'Unauthorized' })
    const out = await (await handleFetch(post({ url: 'https://api.example.com' }), { lookup: publicLookup, fetchImpl })).json()
    expect(out.status).toBe(401)
  })

  it('re-checks redirects and refuses one that points inside the network', async () => {
    const fetchImpl = async () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } })
    const response = await handleFetch(post({ url: 'https://api.example.com' }), { lookup: publicLookup, fetchImpl })
    expect(response.status).toBe(400)
    expect((await response.json()).error.code).toBe('blocked_address')
  })

  it('drops credentials when a redirect leaves the original site', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: 'https://other.example.net/y' } }))
      .mockResolvedValueOnce(new Response('[]', { status: 200 }))
    await handleFetch(post({ url: 'https://api.example.com', headers: { Authorization: 'Bearer abc', 'X-Trace': '1' } }), {
      lookup: publicLookup,
      fetchImpl,
    })
    const second = fetchImpl.mock.calls[1][1].headers
    expect(second.Authorization).toBeUndefined()
    expect(second['X-Trace']).toBe('1')
  })

  it('refuses GET and bodies that are not JSON', async () => {
    expect((await handleFetch(new Request('http://localhost/api/fetch'))).status).toBe(405)
    const bad = new Request('http://localhost/api/fetch', { method: 'POST', body: 'nope' })
    expect((await handleFetch(bad, { lookup: publicLookup })).status).toBe(400)
  })
})
