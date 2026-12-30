import { describe, expect, it } from 'vitest'
import { ApiError } from './api'
import { apiMessage, explainError } from './explain'

describe('explainError', () => {
  it('explains 401 using the auth scheme the API asks for', () => {
    const out = explainError(new ApiError('status', 'x', { status: 401, headers: { 'www-authenticate': 'Bearer realm="api"' }, body: '{"message":"Bad credentials"}' }))
    expect(out.title).toContain('401')
    expect(out.fix).toContain('Bearer')
    expect(out.apiSaid).toBe('Bad credentials')
  })
  it('tells a rate-limit 403 apart from a permission 403', () => {
    expect(explainError(new ApiError('status', 'x', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })).title).toContain('Rate limit')
    expect(explainError(new ApiError('status', 'x', { status: 403, headers: {} })).title).toContain("isn't allowed")
  })
  it('reads Retry-After for 429', () => {
    expect(explainError(new ApiError('status', 'x', { status: 429, headers: { 'retry-after': '30' } })).fix).toContain('30 seconds')
  })
  it('explains proxy, CORS and HTML responses', () => {
    expect(explainError(new ApiError('proxy', 'm', { code: 'blocked_address' })).title).toContain('private')
    expect(explainError(new ApiError('network', 'm', { code: 'cors_or_network' })).detail).toContain('CORS')
    expect(explainError(new ApiError('parse', 'm', { contentType: 'text/html' })).title).toContain('web page')
  })
  it('falls back to the plain message', () => {
    expect(explainError(new Error('boom')).title).toBe('boom')
  })
})

describe('apiMessage', () => {
  it('finds common error shapes', () => {
    expect(apiMessage('{"error":{"message":"No such customer"}}')).toBe('No such customer')
    expect(apiMessage('{"errors":[{"detail":"Bad page"}]}')).toBe('Bad page')
    expect(apiMessage('<html>')).toBe('')
  })
})
