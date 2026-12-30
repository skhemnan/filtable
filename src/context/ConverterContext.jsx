import { createContext, useContext, useRef, useState } from 'react'
import { collectFields, flattenRecord } from '../lib/csv'
import { ApiError, callApi } from '../lib/api'
import { buildRequest, emptyAuth } from '../lib/request'
import { defaultRecordsPath, findArrays, recordsAt } from '../lib/records'
import { nextPageUrl } from '../lib/pagination'

export const ConverterContext = createContext()
export const useConverter = () => useContext(ConverterContext)

export const MAX_PAGES_LIMIT = 20

const initialForm = () => ({
  source: 'url', // 'url' | 'paste' | 'file'
  url: '',
  auth: emptyAuth(),
  pagination: { mode: 'auto', pageParam: 'page', maxPages: 5 },
  pasted: '',
})

const makeFields = (flatRecords, previous = []) => {
  const before = new Map(previous.map(field => [field.title, field]))
  return collectFields(flatRecords).map(title => ({
    id: crypto.randomUUID(),
    title,
    selected: before.get(title)?.selected ?? false,
    label: before.get(title)?.label ?? '',
  }))
}

const ConverterContextProvider = ({ children }) => {
  const [form, setFormState] = useState(initialForm)
  const [pages, setPages] = useState([]) // raw JSON of each page, kept so the row source can change
  const [arrays, setArrays] = useState([])
  const [recordsPath, setRecordsPathState] = useState('')
  const [records, setRecords] = useState([])
  const [fields, setFields] = useState([])
  const [status, setStatus] = useState({ loading: false, error: null, info: '' })
  const runId = useRef(0)

  const setForm = patch => setFormState(current => ({ ...current, ...patch }))

  const applyPages = (jsonPages, path, previousFields = []) => {
    const flat = jsonPages.flatMap(json => recordsAt(json, path)).map(flattenRecord)
    if (!flat.length) throw new ApiError('empty', 'The response has no records to turn into rows.')
    setRecordsPathState(path)
    setRecords(flat)
    setFields(makeFields(flat, previousFields))
    return flat
  }

  const reset = () => {
    setPages([])
    setArrays([])
    setRecords([])
    setFields([])
  }

  // Fetches the URL, following pages as set, and returns the raw JSON of each page.
  const fetchPages = async (settings, run) => {
    const { url, auth, pagination } = settings
    const maxPages = Math.min(Math.max(Number(pagination.maxPages) || 1, 1), MAX_PAGES_LIMIT)
    const jsonPages = []
    const seen = new Set()
    let next = url
    let path = null
    let via = ''
    while (next && jsonPages.length < maxPages && !seen.has(next)) {
      seen.add(next)
      setStatus({ loading: true, error: null, info: jsonPages.length ? `Fetching page ${jsonPages.length + 1}…` : '' })
      // Auth is applied to every page, so a query-string key survives next links that drop it.
      const request = buildRequest(next, auth)
      const page = await callApi(request.url, request.headers)
      if (run !== runId.current) return null
      via = page.via
      jsonPages.push(page.json)
      if (path === null) path = settings.recordsPath ?? defaultRecordsPath(page.json)
      next = nextPageUrl(
        { url: next, json: page.json, headers: page.headers, records: recordsAt(page.json, path) },
        pagination
      )
    }
    return { jsonPages, path, via, more: Boolean(next) && !seen.has(next) }
  }

  const readSource = async (settings, file, run) => {
    if (settings.source === 'paste' || settings.source === 'file') {
      const text = settings.source === 'file' ? await file.text() : settings.pasted
      let json
      try {
        json = JSON.parse(text)
      } catch {
        throw new ApiError('parse', "That text isn't valid JSON.")
      }
      return { jsonPages: [json], path: settings.recordsPath ?? defaultRecordsPath(json), via: 'local', more: false }
    }
    if (!settings.url.trim()) throw new ApiError('parse', 'Paste an API URL first.')
    return fetchPages({ ...settings, url: settings.url.trim() }, run)
  }

  // Loads data from the chosen source. `options.recipe` (milestone 4) can preset the row path and columns.
  const load = async ({ file, recipe } = {}) => {
    const run = ++runId.current
    const settings = { ...form, recordsPath: recipe?.recordsPath }
    setStatus({ loading: true, error: null, info: '' })
    reset()
    try {
      const result = await readSource(settings, file, run)
      if (!result || run !== runId.current) return
      const { jsonPages, path, via, more } = result
      setPages(jsonPages)
      setArrays(findArrays(jsonPages[0]))
      const preset = recipe?.columns?.map(c => ({ title: c.field, selected: true, label: c.label ?? '' })) ?? []
      const flat = applyPages(jsonPages, path, preset)
      const pageText = jsonPages.length === 1 ? '1 page' : `${jsonPages.length} pages`
      const source = via === 'server' ? ' through the Filtable server' : via === 'browser' ? ' directly from your browser' : ''
      setStatus({
        loading: false,
        error: null,
        info: `Loaded ${flat.length} rows from ${pageText}${source}.${more ? ' More pages exist; raise the page limit to get them.' : ''}`,
      })
    } catch (error) {
      if (run !== runId.current) return
      setStatus({ loading: false, error, info: '' })
    }
  }

  const setRecordsPath = path => {
    try {
      applyPages(pages, path, fields)
    } catch (error) {
      setStatus(current => ({ ...current, error }))
    }
  }

  const handleChecked = id =>
    setFields(current => current.map(field => (field.id === id ? { ...field, selected: !field.selected } : field)))

  const setLabel = (id, label) =>
    setFields(current => current.map(field => (field.id === id ? { ...field, label } : field)))

  const setAll = selected => setFields(current => current.map(field => ({ ...field, selected })))

  const columns = fields.filter(field => field.selected).map(field => ({ field: field.title, label: field.label || field.title }))

  return (
    <ConverterContext.Provider
      value={{
        form, setForm, load, status, setStatus,
        arrays, recordsPath, setRecordsPath,
        records, fields, setFields, columns, handleChecked, setLabel, setAll,
      }}
    >
      {children}
    </ConverterContext.Provider>
  )
}

export default ConverterContextProvider
