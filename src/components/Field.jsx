import { useConverter } from '../context/ConverterContext'

const Field = ({ field }) => {
  const { handleChecked, setLabel } = useConverter()
  return (
    <li className="field">
      <button
        type="button"
        role="checkbox"
        aria-checked={field.selected}
        aria-label={field.title}
        className={field.selected ? 'selected-btn' : 'unselected-btn'}
        onClick={() => handleChecked(field.id)}
      />
      <span className="field-title">{field.title}</span>
      {field.selected && (
        <input
          className="label-input"
          value={field.label}
          placeholder="Column name"
          aria-label={`Column name for ${field.title}`}
          onChange={e => setLabel(field.id, e.target.value)}
        />
      )}
    </li>
  )
}

export default Field
