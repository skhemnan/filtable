import { describe, expect, it } from 'vitest'
import { buildRequest, publicAuth } from './request'
import { defaultRecordsPath, findArrays, recordsAt } from './records'
import { nextPageUrl, parseLinkHeader } from './pagination'

describe('buildRequest', () => {
  it('adds bearer, header, query and basic auth', () => {
    expect(buildRequest('https://a.co/x', { type: 'bearer', token: ' t1 ' }).headers.Authorization).toBe('Bearer t1')
    expect(buildRequest('https://a.co/x', { type: 'header', name: 'X-Api-Key', value: 'k' }).headers['X-Api-Key']).toBe('k')
    expect(buildRequest('https://a.co/x?a=1', { type: 'query', name: 'api_key', value: 'k' }).url).toBe('https://a.co/x?a=1&api_key=k')
    expect(buildRequest('https://a.co/x', { type: 'basic', username: 'sk_test', password: '' }).headers.Authorization).toBe(`Basic ${btoa('sk_test:')}`)
  })
  it('never keeps the secret in what gets saved', () => {
    expect(publicAuth({ type: 'header', name: 'X-Api-Key', value: 'secret' })).toEqual({ type: 'header', name: 'X-Api-Key' })
    expect(JSON.stringify(publicAuth({ type: 'bearer', token: 'secret' }))).not.toContain('secret')
  })
})

describe('findArrays', () => {
  const json = { meta: { total: 2 }, data: [{ id: 1 }, { id: 2 }], included: { tags: [{ t: 'a' }] }, ids: [1, 2, 3] }
  it('lists arrays of objects, biggest first, and skips arrays of plain values', () => {
    expect(findArrays(json)).toEqual([{ path: 'data', count: 2 }, { path: 'included.tags', count: 1 }])
    expect(defaultRecordsPath(json)).toBe('data')
    expect(recordsAt(json, 'included.tags')).toEqual([{ t: 'a' }])
  })
  it('handles a top-level array and a single object', () => {
    expect(defaultRecordsPath([{ a: 1 }])).toBe('')
    expect(recordsAt({ id: 1 }, '')).toEqual([{ id: 1 }])
  })
})

describe('pagination', () => {
  const page = over => ({ url: 'https://api.example.com/items?limit=2', json: {}, headers: {}, records: [{ id: 'a' }, { id: 'b' }], ...over })

  it('reads Link headers', () => {
    expect(parseLinkHeader('<https://x.co/?page=2>; rel="next", <https://x.co/?page=9>; rel="last"').next).toBe('https://x.co/?page=2')
    expect(nextPageUrl(page({ headers: { link: '<https://api.example.com/items?page=2>; rel="next"' } }), {})).toBe('https://api.example.com/items?page=2')
  })
  it('follows next URLs and cursors in the body', () => {
    expect(nextPageUrl(page({ json: { links: { next: '/items?page=3' } } }), {})).toBe('https://api.example.com/items?page=3')
    expect(nextPageUrl(page({ json: { meta: { next_cursor: 'abc' } } }), {})).toBe('https://api.example.com/items?limit=2&cursor=abc')
    expect(nextPageUrl(page({ json: { next: null } }), {})).toBeNull()
  })
  it('handles Stripe has_more with starting_after', () => {
    expect(nextPageUrl(page({ json: { has_more: true } }), {})).toBe('https://api.example.com/items?limit=2&starting_after=b')
    expect(nextPageUrl(page({ json: { has_more: false } }), {})).toBeNull()
  })
  it('counts page numbers and stops on an empty page', () => {
    expect(nextPageUrl(page({ url: 'https://a.co/x?page=4' }), { mode: 'page', pageParam: 'page' })).toBe('https://a.co/x?page=5')
    expect(nextPageUrl(page(), { mode: 'page', pageParam: 'p' })).toBe('https://api.example.com/items?limit=2&p=2')
    expect(nextPageUrl(page({ records: [] }), { mode: 'page' })).toBeNull()
    expect(nextPageUrl(page({ headers: { link: '<https://a.co>; rel="next"' } }), { mode: 'none' })).toBeNull()
  })
  it('ignores non-web next links', () => {
    expect(nextPageUrl(page({ json: { next: 'javascript:alert(1)' } }), {})).toBeNull()
  })
})
