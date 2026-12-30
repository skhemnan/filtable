import { useConverter } from '../context/ConverterContext'
import ArrayPicker from './ArrayPicker'
import AskBox from './AskBox'
import Field from './Field'
import ExportBar from './ExportBar'

const FieldList = () => {
  const { fields, records, setAll } = useConverter()
  if (!fields.length) return null

  return (
    <div>
      <div className="field-list-container">
        <h3>Pick the fields for your spreadsheet</h3>
        <ArrayPicker />
        <AskBox />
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
      <ExportBar />
    </div>
  )
}

export default FieldList
