import { AUTH_TYPES } from '../lib/request'

// Auth settings. Secrets live only in this page's memory: they are never saved or put in share links.
const AuthFields = ({ auth, onChange }) => {
  const set = patch => onChange({ ...auth, ...patch })
  return (
    <div className="auth">
      <label className="row">
        <span>Auth</span>
        <select value={auth.type} onChange={e => set({ type: e.target.value })}>
          {AUTH_TYPES.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </label>
      {auth.type === 'bearer' && (
        <label className="row">
          <span>Token</span>
          <input type="password" autoComplete="off" value={auth.token} onChange={e => set({ token: e.target.value })} placeholder="Paste a token" />
        </label>
      )}
      {(auth.type === 'header' || auth.type === 'query') && (
        <>
          <label className="row">
            <span>{auth.type === 'header' ? 'Header name' : 'Parameter name'}</span>
            <input value={auth.name} onChange={e => set({ name: e.target.value })} placeholder={auth.type === 'header' ? 'X-Api-Key' : 'api_key'} />
          </label>
          <label className="row">
            <span>Key</span>
            <input type="password" autoComplete="off" value={auth.value} onChange={e => set({ value: e.target.value })} placeholder="Paste a key" />
          </label>
        </>
      )}
      {auth.type === 'basic' && (
        <>
          <label className="row">
            <span>Username</span>
            <input type="password" autoComplete="off" value={auth.username} onChange={e => set({ username: e.target.value })} placeholder="Username or API key" />
          </label>
          <label className="row">
            <span>Password</span>
            <input type="password" autoComplete="off" value={auth.password} onChange={e => set({ password: e.target.value })} placeholder="Can be empty" />
          </label>
        </>
      )}
      {auth.type !== 'none' && (
        <p className="hint">Keys are used for this request only. Filtable never saves them, and they are left out of recipes and share links.</p>
      )}
    </div>
  )
}

export default AuthFields
