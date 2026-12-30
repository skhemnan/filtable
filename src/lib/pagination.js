import { getAtPath } from './records.js'

export const PAGINATION_MODES = [
  { value: 'auto', label: 'Follow pages automatically' },
  { value: 'page', label: 'Page number in the URL' },
  { value: 'none', label: 'First page only' },
]

// Reads a Link header such as <https://api.github.com/x?page=2>; rel="next".
export const parseLinkHeader = header => {
  const links = {}
  if (!header) return links
  for (const part of header.split(',')) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="?([^";]+)"?/i)
    if (match) for (const rel of match[2].split(/\s+/)) links[rel.toLowerCase()] = match[1]
  }
  return links
}

// Where common APIs put the next page's full URL.
const nextUrlPaths = [
  'next', 'next_url', 'nextUrl', 'next_page_url', 'nextPageUrl', 'links.next', 'links.next.href',
  '_links.next.href', 'paging.next', 'pagination.next', 'pagination.next_url', 'meta.next', '@odata.nextLink', 'info.next',
]

// Where common APIs put a cursor, and the query parameter that sends it back.
const cursorPaths = [
  ['next_cursor', 'cursor'], ['nextCursor', 'cursor'], ['meta.next_cursor', 'cursor'], ['pagination.next_cursor', 'cursor'],
  ['response_metadata.next_cursor', 'cursor'], ['next_page_token', 'page_token'], ['nextPageToken', 'pageToken'],
  ['pagination.cursor', 'cursor'],
]

const asUrl = (candidate, base) => {
  if (typeof candidate !== 'string' || !candidate) return null
  try {
    const url = new URL(candidate, base)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

const withParam = (base, name, value) => {
  const url = new URL(base)
  url.searchParams.set(name, String(value))
  return url.href
}

// Returns the next page's URL, or null when there are no more pages.
// page: { url, json, headers, records } for the page just fetched.
export const nextPageUrl = (page, settings) => {
  const { mode = 'auto', pageParam = 'page' } = settings
  if (mode === 'none') return null

  if (mode === 'page') {
    if (!page.records.length) return null
    const current = Number(new URL(page.url).searchParams.get(pageParam) ?? 1)
    return withParam(page.url, pageParam, (Number.isFinite(current) ? current : 1) + 1)
  }

  // auto: Link header (GitHub and many REST APIs)
  const link = parseLinkHeader(page.headers?.link).next
  if (link) return asUrl(link, page.url)

  const json = page.json
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    for (const path of nextUrlPaths) {
      const url = asUrl(getAtPath(json, path), page.url)
      if (url) return url
    }
    for (const [path, param] of cursorPaths) {
      const cursor = getAtPath(json, path)
      if ((typeof cursor === 'string' || typeof cursor === 'number') && cursor !== '') {
        return withParam(page.url, param, cursor)
      }
    }
    // Stripe style: { has_more: true, data: [...] } -> ?starting_after=<last id>
    const last = page.records[page.records.length - 1]
    if (json.has_more === true && last?.id != null) return withParam(page.url, 'starting_after', last.id)
  }
  return null
}
