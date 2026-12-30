import { useContext } from 'react'
import { ConverterContext } from '../context/ConverterContext'
import Field from './Field'

const FieldList = () => {
  const { fields, records, setAll, createFilteredArray } = useContext(ConverterContext)
  if (!fields.length) return null
  const selectedCount = fields.filter(field => field.selected).length

  return (
    <div>
      <div className="field-list-container">
        <h3>Select the Fields you want on your CSV:</h3>
        <p className="field-summary">
          {records.length} {records.length === 1 ? 'row' : 'rows'}, {fields.length} fields
          <button type="button" className="link-btn" onClick={() => setAll(true)}>
            Select all
          </button>
          <button type="button" className="link-btn" onClick={() => setAll(false)}>
            Clear
          </button>
        </p>
        <ul>
          {fields.map(field => (
            <Field field={field} key={field.id} />
          ))}
        </ul>
      </div>
      <div className="btn-container">
        <button
          onClick={createFilteredArray}
          className="btn generate-btn"
          disabled={!selectedCount}
        >
          Generate CSV
        </button>
      </div>
    </div>
  )
}

export default FieldList
