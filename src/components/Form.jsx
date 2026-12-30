import { useContext, useState } from 'react'
import { ConverterContext } from '../context/ConverterContext'

const Form = () => {
  const { getData, status } = useContext(ConverterContext)
  const [url, setUrl] = useState('')

  const handleSubmit = e => {
    e.preventDefault()
    getData(url.trim())
  }

  return (
    <div className="form-container">
      <form onSubmit={handleSubmit} className="form">
        <input
          type="url"
          placeholder="Paste URL here"
          onChange={e => setUrl(e.target.value)}
          value={url}
          required
          className="url-bar"
          aria-label="API URL"
        />
        <button type="submit" className="btn search-btn" disabled={status.loading}>
          {status.loading ? 'Loading…' : 'Get Fields'}
        </button>
      </form>
      {status.error && (
        <p className="error" role="alert">
          {status.error}
        </p>
      )}
    </div>
  )
}

export default Form
