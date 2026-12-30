import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import App from './App'

describe('App', () => {
  it('renders the start screen', () => {
    const html = renderToString(<App />)
    expect(html).toContain('API URL')
    expect(html).toContain('Get Fields')
  })
})
