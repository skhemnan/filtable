import { lookup as dnsLookup } from 'node:dns/promises'
import { ProxyError, checkTarget } from './network.js'

const MAX_BODY_BYTES = 5 * 1024 * 1024
const MAX_REQUEST_BYTES = 32 * 1024
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 15_000

// Request headers the caller may not set. Everything else (Authorization, X-Api-Key, ...) passes through.
const forbiddenHeaders = new Set([
  'host', 'connection', 'content-length', 'transfer-encoding', 'upgrade', 'cookie',
  'proxy-authorization', 'te', 'trailer', 'keep-alive', 'expect',
])
const credentialHeaders = /^(authorization|x-api-key|api-key|apikey|x-auth-token)$/i

// Response headers worth passing back: content type, pagination and rate-limit hints.
const passHeaders = /^(content-type|link|retry-after|www-authenticate|x-ratelimit-.*|ratelimit.*|x-rate-limit-.*|x-total-count)$/i

const defaultLookup = host => dnsLookup(host, { all: true, verbatim: true })

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

const readLimited = async (response, limit) => {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new ProxyError('too_large', 'The response is larger than 5 MB.', 413)
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

const cleanHeaders = input => {
  const headers = {}
  if (!input || typeof input !== 'object') return headers
  for (const [name, value] of Object.entries(input)) {
    if (typeof value !== 'string' || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) continue
    if (forbiddenHeaders.has(name.toLowerCase())) continue
    if (/[\r\n]/.test(value)) continue
    headers[name] = value
  }
  return headers
}

// POST { url, headers } -> calls the API server-side and returns
// { status, statusText, headers, body }. Keys are used for this one call and never stored or logged.
export const handleFetch = async (request, { lookup = defaultLookup, fetchImpl = fetch } = {}) => {
  if (request.method !== 'POST') return json(405, { error: { code: 'method', message: 'Use POST.' } })
  try {
    const raw = await request.text()
    if (raw.length > MAX_REQUEST_BYTES) throw new ProxyError('invalid_request', 'Request too large.')
    let input
    try {
      input = JSON.parse(raw)
    } catch {
      throw new ProxyError('invalid_request', 'Send JSON with a url field.')
    }
    let headers = cleanHeaders(input.headers)
    let url = await checkTarget(String(input.url ?? ''), lookup)

    for (let hop = 0; ; hop++) {
      let response
      try {
        response = await fetchImpl(url, {
          method: 'GET',
          headers: { accept: 'application/json', 'user-agent': 'Filtable/2.0', ...headers },
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
      } catch (error) {
        if (error?.name === 'TimeoutError') {
          throw new ProxyError('timeout', 'The API took longer than 15 seconds to answer.', 504)
        }
        throw new ProxyError('unreachable', "Filtable couldn't connect to that server.", 502)
      }

      const location = response.headers.get('location')
      if (response.status >= 300 && response.status < 400 && location) {
        if (hop >= MAX_REDIRECTS) throw new ProxyError('redirects', 'The API redirected too many times.', 502)
        const next = await checkTarget(new URL(location, url).href, lookup)
        // Like browsers, drop credentials when a redirect leaves the original site.
        if (next.origin !== url.origin) {
          headers = Object.fromEntries(Object.entries(headers).filter(([name]) => !credentialHeaders.test(name)))
        }
        url = next
        continue
      }

      const body = await readLimited(response, MAX_BODY_BYTES)
      const passed = {}
      response.headers.forEach((value, name) => {
        if (passHeaders.test(name)) passed[name] = value
      })
      return json(200, {
        status: response.status,
        statusText: response.statusText,
        url: url.href,
        headers: passed,
        body,
      })
    }
  } catch (error) {
    if (error instanceof ProxyError) return json(error.status, { error: { code: error.code, message: error.message } })
    return json(500, { error: { code: 'internal', message: 'Something went wrong in the Filtable server.' } })
  }
}
