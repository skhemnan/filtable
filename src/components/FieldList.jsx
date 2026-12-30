import { useConverter } from '../context/ConverterContext'
import { downloadCSV, toCSV } from '../lib/csv'
import ArrayPicker from './ArrayPicker'
import Field from './Field'

const FieldList = () => {
  const { fields, records, columns, setAll } = useConverter()
  if (!fields.length) return null

  return (
    <div>
      <div className="field-list-container">
        <h3>Select the Fields you want on your CSV:</h3>
        <ArrayPicker />
        <p className="field-summary">
          {records.length} {records.length === 1 ? 'row' : 'rows'}, {fields.length} fields
          <button type="button" className="link-btn" onClick={() => setAll(true)}>Select all</button>
          <button type="button" className="link-btn" onClick={() => setAll(false)}>Clear</button>
        </p>
        <ul>
          {fields.map(field => (
            <Field field={field} key={field.id} />
          ))}
        </ul>
      </div>
      <div className="btn-container">
        <button onClick={() => downloadCSV(toCSV(records, columns))} className="btn generate-btn" disabled={!columns.length}>
          Generate CSV
        </button>
      </div>
    </div>
  )
}

export default FieldList
