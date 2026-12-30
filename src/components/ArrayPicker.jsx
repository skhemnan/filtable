import { useConverter } from '../context/ConverterContext'

// When a response has more than one list, lets the user choose which one becomes the rows.
const ArrayPicker = () => {
  const { arrays, recordsPath, setRecordsPath } = useConverter()
  if (arrays.length < 2) return null
  return (
    <label className="row array-picker">
      <span>Rows come from</span>
      <select value={recordsPath} onChange={e => setRecordsPath(e.target.value)}>
        {arrays.map(a => (
          <option key={a.path} value={a.path}>
            {a.path || '(top-level list)'} ({a.count} {a.count === 1 ? 'item' : 'items'} on page 1)
          </option>
        ))}
      </select>
    </label>
  )
}

export default ArrayPicker
