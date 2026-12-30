import { publicAuth } from './request.js'

// A recipe is everything needed to re-run an export, minus secrets:
// URL, auth type (never the key), page settings, row source and chosen columns.

const STORAGE_KEY = 'filtable.recipes.v1'

// Query parameters that usually hold secrets. They are removed from saved and shared URLs.
const SECRET_PARAMS = /^(api[_-]?key|apikey|key|token|access[_-]?token|auth|client[_-]?secret|secret|password|pwd|sig|signature|private[_-]?token)$/i

export const scrubUrl = (rawUrl, auth) => {
  try {
    const url = new URL(rawUrl)
    const removed = []
    for (const name of [...url.searchParams.keys()]) {
      if (SECRET_PARAMS.test(name) || (auth?.type === 'query' && name === auth.name)) {
        url.searchParams.delete(name)
        removed.push(name)
      }
    }
    return { url: url.href, removed }
  } catch {
    return { url: rawUrl, removed: [] }
  }
}

export const makeRecipe = ({ name, form, recordsPath, columns }) => {
  const { url, removed } = scrubUrl(form.url.trim(), form.auth)
  return {
    recipe: {
      id: crypto.randomUUID(),
      name: name.trim() || new URL(url).hostname,
      createdAt: new Date().toISOString(),
      url,
      auth: publicAuth(form.auth),
      pagination: { ...form.pagination },
      recordsPath,
      columns: columns.map(c => ({ field: c.field, label: c.label })),
    },
    removed,
  }
}

const isRecipe = value =>
  value && typeof value === 'object' && typeof value.url === 'string' && Array.isArray(value.columns) &&
  value.columns.every(c => c && typeof c.field === 'string')

export const loadRecipes = (storage = globalThis.localStorage) => {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isRecipe) : []
  } catch {
    return []
  }
}

export const saveRecipes = (recipes, storage = globalThis.localStorage) =>
  storage?.setItem(STORAGE_KEY, JSON.stringify(recipes))

const toBase64Url = text =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = text =>
  new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))

// Share links carry the recipe in the URL fragment, which browsers never send to a server.
export const shareLink = (recipe, base) => {
  const { id, createdAt, ...shared } = recipe
  return `${base}#recipe=${toBase64Url(JSON.stringify(shared))}`
}

export const recipeFromHash = hash => {
  const match = /(?:^#|&)recipe=([A-Za-z0-9_-]+)/.exec(hash ?? '')
  if (!match) return null
  try {
    const recipe = JSON.parse(fromBase64Url(match[1]))
    if (!isRecipe(recipe)) return null
    const { url } = scrubUrl(recipe.url, recipe.auth)
    return { ...recipe, url, id: crypto.randomUUID(), auth: publicAuth(recipe.auth ?? { type: 'none' }) }
  } catch {
    return null
  }
}
