// Turns a failed call into what happened and what to try, the way a support engineer would explain it.

const pick = (obj, paths) => {
  for (const path of paths) {
    const value = path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), obj)
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

// The API's own error text, if it sent any.
export const apiMessage = body => {
  if (!body) return ''
  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    return ''
  }
  const text = pick(parsed, ['error.message', 'message', 'error_description', 'error', 'detail', 'errors.0.message', 'errors.0.detail', 'title'])
  return text.length > 240 ? `${text.slice(0, 237)}...` : text
}

const header = (headers, name) => headers?.[name] ?? headers?.[name.toLowerCase()]

const retryText = headers => {
  const retry = header(headers, 'retry-after')
  if (retry) {
    const seconds = Number(retry)
    if (Number.isFinite(seconds)) return seconds <= 90 ? `about ${seconds} seconds` : `about ${Math.ceil(seconds / 60)} minutes`
    const date = new Date(retry)
    if (!Number.isNaN(date.getTime())) return `after ${date.toLocaleTimeString()}`
  }
  const reset = Number(header(headers, 'x-ratelimit-reset'))
  if (Number.isFinite(reset) && reset > 1e9) return `after ${new Date(reset * 1000).toLocaleTimeString()}`
  return ''
}

const byStatus = (status, headers) => {
  const auth = (header(headers, 'www-authenticate') ?? '').split(' ')[0]
  switch (true) {
    case status === 400:
      return { title: 'The API rejected the request (400)', detail: 'Something in the URL or its parameters is not what the API expects.', fix: "Check the parameter names and values against the API's docs." }
    case status === 401:
      return {
        title: "The API doesn't know who you are (401)",
        detail: 'The key is missing, mistyped, expired, or sent in the wrong place.',
        fix: auth
          ? `This API asks for ${auth} auth. Choose that type, paste the key again, and check for extra spaces.`
          : "Check the auth type the API's docs ask for (bearer token, a header like X-Api-Key, or a URL parameter), then paste the key again.",
      }
    case status === 403 && header(headers, 'x-ratelimit-remaining') === '0':
      return { title: 'Rate limit reached (403)', detail: 'You have used up the requests this API allows for now.', fix: `Wait ${retryText(headers) || 'a little while'}, lower the page limit, or use a key with a higher limit.` }
    case status === 403:
      return { title: "The key works, but it isn't allowed to read this (403)", detail: "The API recognised you, but this key or account doesn't have permission for this resource.", fix: 'Give the key the right scope or role (for example read access to this resource), or use a key from an account that can see it.' }
    case status === 404:
      return { title: 'Nothing at that address (404)', detail: 'The path is wrong, the item was deleted, or the API hides private items as "not found" when the key cannot see them.', fix: 'Check the path and IDs in the URL. For private data, also check the key has access.' }
    case status === 405:
      return { title: 'This endpoint does not support reading (405)', detail: 'Filtable sends GET requests, and this URL expects something else, such as POST.', fix: 'Find the list or search endpoint in the docs that works with GET.' }
    case status === 408 || status === 504:
      return { title: `The API took too long (${status})`, detail: 'The request timed out before the API answered.', fix: 'Try again, or ask for less data at once with a smaller page size.' }
    case status === 410:
      return { title: 'That endpoint has been retired (410)', detail: 'The API no longer serves this address.', fix: 'Look for the newer version of the endpoint in the docs.' }
    case status === 422:
      return { title: 'The API could not use those parameters (422)', detail: 'The request was understood, but a value failed the API checks.', fix: "Read the API's message below. It usually names the parameter." }
    case status === 429:
      return { title: 'Too many requests (429)', detail: 'The API is limiting how fast you can call it.', fix: `Wait ${retryText(headers) || 'a minute'} and try again, or lower the page limit.` }
    case status >= 500:
      return { title: `The API had a problem on its side (${status})`, detail: 'This is an error inside the API, not something in your request.', fix: 'Try again shortly. If it keeps happening, check the provider\'s status page.' }
    default:
      return { title: `The API answered ${status}`, detail: 'The request did not succeed.', fix: "Check the API's message below and its docs." }
  }
}

const byCode = {
  blocked_address: { title: 'That address is private', detail: 'Filtable only calls public internet addresses, so it never reaches private or internal networks.', fix: 'Use the public URL of the API.' },
  invalid_url: { title: 'That URL is not usable', fix: 'Paste the full address starting with https://, and put keys in the auth fields.' },
  dns: { title: "That server doesn't exist", fix: 'Check the spelling of the domain.' },
  timeout: { title: 'The API took too long', detail: 'No answer after 15 seconds.', fix: 'Try again, or request fewer items per page.' },
  unreachable: { title: "Couldn't connect to the API", detail: 'The server refused the connection or the secure connection failed.', fix: 'Check the URL, and whether the API is up.' },
  too_large: { title: 'The response is too big', detail: 'Filtable reads up to 5 MB per page.', fix: 'Ask for fewer items per page, for example with a limit or per_page parameter.' },
  redirects: { title: 'Too many redirects', fix: 'Use the final address the API redirects to.' },
  cors_or_network: {
    title: "Your browser couldn't reach that URL",
    detail: 'Many APIs block calls made straight from a web page (a browser rule called CORS). This copy of Filtable is running without its server function, so the call went from your browser.',
    fix: 'Run Filtable with its server (npm run dev, or the Netlify deploy), or check that the URL is right.',
  },
}

export const explainError = error => {
  if (!error) return null
  const base = { title: error.message, detail: '', fix: '', apiSaid: '' }
  if (error.kind === 'status') return { ...base, ...byStatus(error.status, error.headers), apiSaid: apiMessage(error.body) }
  if (error.code && byCode[error.code]) return { ...base, detail: error.message, ...byCode[error.code] }
  if (error.kind === 'parse') {
    const html = /html/i.test(error.contentType ?? '')
    return {
      ...base,
      title: html ? 'That URL returned a web page, not data' : error.message,
      detail: html ? 'Filtable needs an API endpoint that answers with JSON.' : '',
      fix: html ? 'Look for the API URL in the docs. It often starts with api. or contains /api/ or /v1/.' : 'Check that the text is complete JSON.',
    }
  }
  if (error.kind === 'empty') {
    return { ...base, fix: 'Choose another list under "Rows come from", or check that the request returns items.' }
  }
  return base
}
