const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export const getAtPath = (json, path) =>
  !path ? json : path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), json)

// Every array of objects in the response (up to 4 levels deep), biggest first,
// so the user can choose which list becomes the rows.
export const findArrays = (json, maxDepth = 4) => {
  const found = []
  const walk = (value, path, depth) => {
    if (Array.isArray(value)) {
      const objects = value.filter(isPlainObject)
      if (objects.length) found.push({ path, count: objects.length })
      return
    }
    if (!isPlainObject(value) || depth >= maxDepth) return
    for (const [key, child] of Object.entries(value)) {
      if (key.includes('.')) continue
      walk(child, path ? `${path}.${key}` : key, depth + 1)
    }
  }
  walk(json, '', 0)
  return found.sort((a, b) => b.count - a.count || a.path.split('.').length - b.path.split('.').length)
}

// The records at a path. With no arrays at all, a single object becomes one row.
export const recordsAt = (json, path) => {
  const value = getAtPath(json, path)
  if (Array.isArray(value)) return value.filter(isPlainObject)
  if (isPlainObject(value)) return [value]
  return []
}

export const defaultRecordsPath = json => {
  const arrays = findArrays(json)
  return arrays.length ? arrays[0].path : ''
}
