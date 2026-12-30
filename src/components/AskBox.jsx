import { useState } from 'react'
import { useConverter } from '../context/ConverterContext'
import { applyPicks, pickFields } from '../lib/ai'

// "Order id, customer email and total" -> Claude picks and names the columns.
const AskBox = () => {
  const { fields, setFields } = useConverter()
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({ text: '', error: false })

  const ask = async e => {
    e.preventDefault()
    setBusy(true)
    setMessage({ text: '', error: false })
    try {
      const { columns, note } = await pickFields(prompt.trim(), fields.map(f => f.title))
      if (!columns.length) {
        setMessage({ text: note || 'No fields matched. Try other words, or pick by hand.', error: true })
      } else {
        setFields(current => applyPicks(current, columns))
        setMessage({ text: `Picked ${columns.length} ${columns.length === 1 ? 'column' : 'columns'}. ${note}`.trim(), error: false })
      }
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="ask" onSubmit={ask}>
      <label className="row">
        <span>Describe the columns</span>
        <input
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          maxLength={500}
          placeholder="order id, customer email and total"
          aria-label="Describe the columns you want"
        />
        <button className="btn secondary small" type="submit" disabled={busy || !prompt.trim()}>
          {busy ? 'Picking…' : 'Pick for me'}
        </button>
      </label>
      <p className={message.error ? 'hint error-text' : 'hint'} role="status">
        {message.text || 'Claude sees only the field names, never your data.'}
      </p>
    </form>
  )
}

export default AskBox
