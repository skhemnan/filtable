import { useContext } from 'react'
import { ConverterContext } from '../context/ConverterContext'

const Field = ({ field }) => {
  const { handleChecked } = useContext(ConverterContext)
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
    </li>
  )
}

export default Field
