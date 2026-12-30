// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

const proxyReply = (body, headers = {}) =>
  new Response(JSON.stringify({ status: 200, statusText: 'OK', headers, body: JSON.stringify(body) }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })

describe('Filtable flows', () => {
  it('turns pasted JSON into fields and builds columns from every row', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Paste JSON' }))
    fireEvent.change(screen.getByLabelText('JSON'), {
      target: { value: JSON.stringify({ data: [{ id: 1 }, { id: 2, user: { email: 'a@b.co' } }] }) },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Get Fields' }))
    await screen.findByText('user.email')
    expect(screen.getByText(/2 rows, 2 fields/)).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: 'id' }))
    expect(screen.getByRole('button', { name: 'Download CSV' }).disabled).toBe(false)
  })

  it('calls the API through the server, sends the bearer token and follows pages', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(proxyReply({ items: [{ id: 1 }], next: 'https://api.example.com/items?page=2' }))
      .mockResolvedValueOnce(proxyReply({ items: [{ id: 2 }], next: null }))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'https://api.example.com/items' } })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bearer' } })
    fireEvent.change(screen.getByPlaceholderText('Paste a token'), { target: { value: 'tok' } })
    fireEvent.click(screen.getByRole('button', { name: 'Get Fields' }))
    await screen.findByText(/Loaded 2 rows from 2 pages through the Filtable server/)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const firstBody = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/fetch')
    expect(firstBody.headers.Authorization).toBe('Bearer tok')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).url).toBe('https://api.example.com/items?page=2')
  })

  it('explains a 401 in plain words', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 401, statusText: 'Unauthorized', headers: {}, body: '{"message":"Bad credentials"}' }), { status: 200 })
      )
    )
    render(<App />)
    fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'https://api.example.com/me' } })
    fireEvent.click(screen.getByRole('button', { name: 'Get Fields' }))
    await screen.findByText(/doesn't know who you are/)
    expect(screen.getByText(/Bad credentials/)).toBeTruthy()
  })

  it('saves a recipe without the key and runs it again', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => proxyReply([{ id: 1, name: 'Ann' }])))
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    render(<App />)
    fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'https://api.example.com/people?api_key=SECRET' } })
    fireEvent.click(screen.getByRole('button', { name: 'Get Fields' }))
    await screen.findByText('name')
    fireEvent.click(screen.getByRole('checkbox', { name: 'name' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save recipe' }))
    fireEvent.change(screen.getByLabelText('Recipe name'), { target: { value: 'People' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText(/Saved "People"/)
    expect(localStorage.getItem('filtable.recipes.v1')).not.toContain('SECRET')
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'name' }).getAttribute('aria-checked')).toBe('true'))
  })
})
