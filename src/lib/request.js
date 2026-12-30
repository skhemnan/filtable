// Builds the URL and headers for an API call from the auth settings in the form.
// Secrets stay in memory: nothing here writes them anywhere.
export const AUTH_TYPES = [
  { value: 'none', label: 'No auth' },
  { value: 'bearer', label: 'Bearer token' },
  { value: 'header', label: 'API key in a header' },
  { value: 'query', label: 'API key in the URL' },
  { value: 'basic', label: 'Username and password (Basic)' },
]

export const emptyAuth = () => ({ type: 'none', token: '', name: '', value: '', username: '', password: '' })

const base64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

export const buildRequest = (rawUrl, auth = emptyAuth()) => {
  const url = new URL(rawUrl)
  const headers = {}
  switch (auth.type) {
    case 'bearer':
      if (auth.token) headers.Authorization = `Bearer ${auth.token.trim()}`
      break
    case 'header':
      if (auth.name && auth.value) headers[auth.name.trim()] = auth.value.trim()
      break
    case 'query':
      if (auth.name && auth.value) url.searchParams.set(auth.name.trim(), auth.value.trim())
      break
    case 'basic':
      if (auth.username || auth.password) headers.Authorization = `Basic ${base64(`${auth.username}:${auth.password}`)}`
      break
    default:
      break
  }
  return { url: url.href, headers }
}

// The parts of an auth setting that are safe to save or share: never the secret itself.
export const publicAuth = auth => ({ type: auth.type, name: auth.type === 'header' || auth.type === 'query' ? auth.name : '' })
