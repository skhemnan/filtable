import { useState } from 'react'
import { MAX_PAGES_LIMIT, useConverter } from '../context/ConverterContext'
import { PAGINATION_MODES } from '../lib/pagination'
import AuthFields from './AuthFields'

const SOURCES = [
  { value: 'url', label: 'API URL' },
  { value: 'paste', label: 'Paste JSON' },
  { value: 'file', label: 'Upload file' },
]

const Form = () => {
  const { form, setForm, load, status } = useConverter()
  const [file, setFile] = useState(null)
  const [showOptions, setShowOptions] = useState(false)
  const pagination = form.pagination
  const setPagination = patch => setForm({ pagination: { ...pagination, ...patch } })

  const handleSubmit = e => {
    e.preventDefault()
    load({ file })
  }

  return (
    <div className="form-container">
      <div className="tabs" role="tablist">
        {SOURCES.map(s => (
          <button
            key={s.value}
            type="button"
            role="tab"
            aria-selected={form.source === s.value}
            className={form.source === s.value ? 'tab active' : 'tab'}
            onClick={() => setForm({ source: s.value })}
          >
            {s.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="panel">
        {form.source === 'url' && (
          <>
            <div className="url-row">
              <input
                type="url"
                placeholder="https://api.example.com/v1/orders"
                onChange={e => setForm({ url: e.target.value })}
                value={form.url}
                required
                className="url-bar"
                aria-label="API URL"
              />
            </div>
            <AuthFields auth={form.auth} onChange={auth => setForm({ auth })} />
            <button type="button" className="link-btn" onClick={() => setShowOptions(v => !v)}>
              {showOptions ? 'Hide page options' : 'Page options'}
            </button>
            {showOptions && (
              <div className="auth">
                <label className="row">
                  <span>Pages</span>
                  <select value={pagination.mode} onChange={e => setPagination({ mode: e.target.value })}>
                    {PAGINATION_MODES.map(m => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </label>
                {pagination.mode === 'page' && (
                  <label className="row">
                    <span>Page parameter</span>
                    <input value={pagination.pageParam} onChange={e => setPagination({ pageParam: e.target.value })} />
                  </label>
                )}
                {pagination.mode !== 'none' && (
                  <label className="row">
                    <span>Most pages</span>
                    <input
                      type="number"
                      min="1"
                      max={MAX_PAGES_LIMIT}
                      value={pagination.maxPages}
                      onChange={e => setPagination({ maxPages: e.target.value })}
                    />
                  </label>
                )}
                <p className="hint">
                  Automatic mode follows Link headers, next links and cursors in the response, and Stripe-style has_more lists.
                </p>
              </div>
            )}
          </>
        )}

        {form.source === 'paste' && (
          <textarea
            className="json-input"
            placeholder='[{"id": 1, "name": "Ann"}]'
            value={form.pasted}
            onChange={e => setForm({ pasted: e.target.value })}
            required
            aria-label="JSON"
          />
        )}

        {form.source === 'file' && (
          <input
            type="file"
            accept=".json,application/json"
            onChange={e => setFile(e.target.files?.[0] ?? null)}
            required
            aria-label="JSON file"
          />
        )}

        <div className="btn-container">
          <button type="submit" className="btn" disabled={status.loading}>
            {status.loading ? 'Loading…' : 'Get Fields'}
          </button>
        </div>
      </form>
      {status.info && !status.error && <p className="info">{status.info}</p>}
    </div>
  )
}

export default Form
