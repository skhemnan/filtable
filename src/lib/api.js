// Calls an API through Filtable's server function (/api/fetch), which avoids CORS and keeps
// private network addresses out of reach. Falls back to a direct browser call when the
// app is hosted without the function (for example a plain static host).

export class ApiError extends Error {
  constructor(kind, message, extra = {}) {
    super(message)
    this.kind = kind // 'network' | 'proxy' | 'status' | 'parse' | 'empty'
    Object.assign(this, extra)
  }
}

const viaServer = async (url, headers) => {
  let response
  try {
    response = await fetch('/api/fetch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, headers }),
    })
  } catch {
    return null
  }
  if (response.status === 404 || response.status === 405) return null // no server function here
  const data = await response.json().catch(() => null)
  if (!data) return null
  if (data.error) throw new ApiError('proxy', data.error.message, { code: data.error.code, httpStatus: response.status })
  return { ...data, via: 'server' }
}

const viaBrowser = async (url, headers) => {
  let response
  try {
    response = await fetch(url, { headers })
  } catch {
    throw new ApiError('network', "The browser couldn't reach that URL.", { code: 'cors_or_network' })
  }
  const passed = {}
  response.headers.forEach((value, name) => (passed[name] = value))
  return { status: response.status, statusText: response.statusText, url, headers: passed, body: await response.text(), via: 'browser' }
}

// Returns { status, headers, json, url, via }. Throws ApiError for anything that isn't 2xx JSON.
export const callApi = async (url, headers = {}) => {
  const result = (await viaServer(url, headers)) ?? (await viaBrowser(url, headers))
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError('status', `The API answered ${result.status} ${result.statusText ?? ''}`.trim(), {
      status: result.status,
      headers: result.headers,
      body: result.body?.slice(0, 2000),
    })
  }
  let json
  try {
    json = JSON.parse(result.body)
  } catch {
    throw new ApiError('parse', "The URL answered, but not with JSON.", {
      contentType: result.headers?.['content-type'],
    })
  }
  return { status: result.status, headers: result.headers ?? {}, json, url: result.url ?? url, via: result.via }
}
