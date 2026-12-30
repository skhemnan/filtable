import { useState } from 'react'
import { useConverter } from '../context/ConverterContext'
import { downloadBlob, downloadCSV, toCSV, toTSV } from '../lib/csv'
import { toXLSX } from '../lib/xlsx'
import { shareLink } from '../lib/recipes'

const ExportBar = () => {
  const { records, columns, form, saveRecipe } = useConverter()
  const [note, setNote] = useState('')
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const disabled = !columns.length

  const flash = text => {
    setNote(text)
    setTimeout(() => setNote(current => (current === text ? '' : current)), 6000)
  }

  const copyForSheets = async () => {
    try {
      await navigator.clipboard.writeText(toTSV(records, columns))
      flash('Copied. Click cell A1 in Google Sheets or Excel and paste.')
    } catch {
      flash("Your browser didn't allow copying. Download the CSV instead.")
    }
  }

  const save = async e => {
    e.preventDefault()
    const { recipe, removed } = saveRecipe(name)
    setNaming(false)
    setName('')
    const link = shareLink(recipe, window.location.origin + window.location.pathname)
    let copied = false
    try {
      await navigator.clipboard.writeText(link)
      copied = true
    } catch {
      copied = false
    }
    const left = removed.length ? ` Left out of the saved URL: ${removed.join(', ')}.` : ''
    flash(`Saved "${recipe.name}".${copied ? ' Share link copied.' : ''}${left}`)
  }

  return (
    <div className="export">
      <div className="btn-container">
        <button className="btn" disabled={disabled} onClick={() => downloadCSV(toCSV(records, columns))}>
          Download CSV
        </button>
        <button className="btn secondary" disabled={disabled} onClick={() => downloadBlob(toXLSX(records, columns), 'filtable_report.xlsx')}>
          Download Excel
        </button>
        <button className="btn secondary" disabled={disabled} onClick={copyForSheets}>
          Copy for Sheets
        </button>
        {form.source === 'url' && !naming && (
          <button className="btn secondary" disabled={disabled} onClick={() => setNaming(true)}>
            Save recipe
          </button>
        )}
      </div>
      {naming && (
        <form className="row recipe-name" onSubmit={save}>
          <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Recipe name, for example Paid orders" aria-label="Recipe name" />
          <button className="btn" type="submit">Save</button>
          <button className="link-btn" type="button" onClick={() => setNaming(false)}>Cancel</button>
        </form>
      )}
      {note && <p className="info" role="status">{note}</p>}
    </div>
  )
}

export default ExportBar
