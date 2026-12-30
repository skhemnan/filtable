import { flatten } from 'flat'

const isPlainObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

// Turns flat's dot paths into readable paths: "items.12.name" -> "items[12].name".
export const toFieldPath = key => key.replace(/\.(\d+)(?=\.|$)/g, '[$1]')

// Finds the list of records to export in an API response.
// Accepts a top-level array, the first property that holds an array of objects,
// or a single object (exported as one row).
export const findRecords = json => {
  if (Array.isArray(json)) return json.filter(isPlainObject)
  if (!isPlainObject(json)) return []
  const nested = Object.values(json).find(
    value => Array.isArray(value) && value.some(isPlainObject)
  )
  if (nested) return nested.filter(isPlainObject)
  return [json]
}

// Flattens one record into { "path[0].to.field": value }.
export const flattenRecord = record => {
  const flat = flatten(record)
  const out = {}
  for (const [key, value] of Object.entries(flat)) out[toFieldPath(key)] = value
  return out
}

// Every field that appears in any record, in first-seen order.
// v1 only looked at the first record, so fields that showed up later were lost.
export const collectFields = flatRecords => {
  const seen = new Set()
  for (const record of flatRecords) for (const key of Object.keys(record)) seen.add(key)
  return [...seen]
}

export const toText = value => {
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') return JSON.stringify(value) // empty {} or [] left by flatten
  return String(value)
}

// Spreadsheet apps run cells that start with = + - @ as formulas.
// Prefix those with an apostrophe unless the cell is a plain number.
export const guardFormula = text =>
  /^[=+\-@\t\r]/.test(text) && !/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(text)
    ? `'${text}`
    : text

// RFC 4180: quote a cell when it holds a comma, quote or line break, and double inner quotes.
export const escapeCell = value => {
  const text = guardFormula(toText(value))
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// columns: field names, or { field, label } to rename a column in the output.
const normalize = columns => columns.map(c => (typeof c === 'string' ? { field: c, label: c } : { field: c.field, label: c.label || c.field }))

export const toCSV = (flatRecords, columns) => {
  const cols = normalize(columns)
  const lines = [cols.map(c => escapeCell(c.label)).join(',')]
  for (const record of flatRecords) lines.push(cols.map(c => escapeCell(record[c.field])).join(','))
  return lines.join('\r\n')
}

// Tab-separated text for pasting into Google Sheets or Excel. Tabs and line breaks
// inside a cell become spaces so every record stays on one row.
export const toTSV = (flatRecords, columns) => {
  const cols = normalize(columns)
  const cell = value => guardFormula(toText(value)).replace(/[\t\r\n]+/g, ' ')
  const lines = [cols.map(c => cell(c.label)).join('\t')]
  for (const record of flatRecords) lines.push(cols.map(c => cell(record[c.field])).join('\t'))
  return lines.join('\n')
}

// Downloads a Blob as a file. A Blob keeps characters like # intact, which the v1 data URL cut off.
export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// The byte-order mark tells Excel the file is UTF-8.
export const downloadCSV = (csv, filename = 'filtable_report.csv') =>
  downloadBlob(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), filename)
