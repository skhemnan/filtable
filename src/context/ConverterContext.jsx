import { createContext, useState } from 'react'
import { collectFields, downloadCSV, findRecords, flattenRecord, toCSV } from '../lib/csv'

export const ConverterContext = createContext()

const ConverterContextProvider = ({ children }) => {
  // fields: [{ id, title, selected }] shown as the checklist
  // records: the API's records, already flattened to { "path.to.field": value }
  const [fields, setFields] = useState([])
  const [records, setRecords] = useState([])
  const [status, setStatus] = useState({ loading: false, error: '' })

  const loadJSON = json => {
    const flatRecords = findRecords(json).map(flattenRecord)
    if (!flatRecords.length) {
      throw new Error('The response has no records to turn into rows.')
    }
    setRecords(flatRecords)
    setFields(
      collectFields(flatRecords).map(title => ({ id: crypto.randomUUID(), title, selected: false }))
    )
  }

  // Fetches the URL in the browser. Many APIs block this (CORS) or need a key;
  // milestone 2 moves the call to a server function for that.
  const getData = async url => {
    setStatus({ loading: true, error: '' })
    setFields([])
    setRecords([])
    try {
      let response
      try {
        response = await fetch(url)
      } catch {
        throw new Error(
          "The browser couldn't reach that URL. The API may block requests from other sites (CORS), or the address may be wrong."
        )
      }
      if (!response.ok) {
        throw new Error(`The API answered ${response.status} ${response.statusText}.`.trim())
      }
      let json
      try {
        json = await response.json()
      } catch {
        throw new Error("That URL didn't return JSON.")
      }
      loadJSON(json)
      setStatus({ loading: false, error: '' })
    } catch (error) {
      setStatus({ loading: false, error: error.message })
    }
  }

  const handleChecked = id =>
    setFields(current =>
      current.map(field => (field.id === id ? { ...field, selected: !field.selected } : field))
    )

  const setAll = selected => setFields(current => current.map(field => ({ ...field, selected })))

  const createFilteredArray = () => {
    const chosen = fields.filter(field => field.selected).map(field => field.title)
    if (!chosen.length) return
    downloadCSV(toCSV(records, chosen))
  }

  return (
    <ConverterContext.Provider
      value={{ fields, records, status, getData, handleChecked, setAll, createFilteredArray }}
    >
      {children}
    </ConverterContext.Provider>
  )
}

export default ConverterContextProvider
