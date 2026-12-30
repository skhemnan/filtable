// Asks the server which fields match a plain-English description. Only field names are sent.
export const pickFields = async (prompt, fieldNames) => {
  let response
  try {
    response = await fetch('/api/pick-fields', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, fields: fieldNames }),
    })
  } catch {
    throw new Error("Couldn't reach the Filtable server. Pick the fields by hand.")
  }
  if (response.status === 404) throw new Error("AI field picking isn't available on this site. Pick the fields by hand.")
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) throw new Error(body?.error?.message ?? 'AI field picking failed. Pick the fields by hand.')
  return body
}

// Puts the picked fields first, in the order Claude gave them, selected and named; the rest are cleared.
export const applyPicks = (fields, picks) => {
  const order = new Map(picks.map((p, i) => [p.field, i]))
  const picked = fields
    .filter(f => order.has(f.title))
    .sort((a, b) => order.get(a.title) - order.get(b.title))
    .map(f => ({ ...f, selected: true, label: picks[order.get(f.title)].label }))
  const rest = fields.filter(f => !order.has(f.title)).map(f => ({ ...f, selected: false }))
  return [...picked, ...rest]
}
