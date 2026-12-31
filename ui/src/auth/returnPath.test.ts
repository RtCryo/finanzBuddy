import { describe, expect, it } from 'vitest'
import { requestedPath, safeReturnPath } from './returnPath'

describe('safeReturnPath', () => {
  it('keeps valid protected workspace paths and their query and hash', () => {
    expect(safeReturnPath('/dashboard')).toBe('/dashboard')
    expect(safeReturnPath('/transactions?page=2#recent')).toBe('/transactions?page=2#recent')
    expect(safeReturnPath('/documents')).toBe('/documents')
    expect(safeReturnPath('/documents/upload')).toBe('/documents/upload')
    expect(safeReturnPath('/documents/4?page=2#row')).toBe('/documents/4?page=2#row')
    expect(safeReturnPath('/rules')).toBe('/rules')
  })

  it('falls back to Dashboard for external, public, or unsafe paths', () => {
    expect(safeReturnPath(null)).toBe('/dashboard')
    expect(safeReturnPath('/login')).toBe('/dashboard')
    expect(safeReturnPath('/auth/callback')).toBe('/dashboard')
    expect(safeReturnPath('https://evil.example/documents')).toBe('/dashboard')
    expect(safeReturnPath('//evil.example/documents')).toBe('/dashboard')
    expect(safeReturnPath('/\\evil.example')).toBe('/dashboard')
    expect(safeReturnPath('/documents/../login')).toBe('/dashboard')
    expect(safeReturnPath('/documents/%2e%2e/login')).toBe('/dashboard')
    expect(safeReturnPath('/documents/4/anything')).toBe('/dashboard')
  })
})

describe('requestedPath', () => {
  it('keeps path, query, and hash', () => {
    expect(requestedPath({ pathname: '/documents/9', search: '?page=2', hash: '#row' }))
      .toBe('/documents/9?page=2#row')
  })

  it('takes the next parameter of the old sign-in addresses only when it is safe', () => {
    expect(requestedPath({ pathname: '/login', search: '?next=%2Fdocuments%2F4%3Fpage%3D2', hash: '' }))
      .toBe('/documents/4?page=2')
    expect(requestedPath({ pathname: '/register/', search: '?next=https%3A%2F%2Fevil.example', hash: '' }))
      .toBe('/dashboard')
    expect(requestedPath({ pathname: '/dashboard', search: '?next=/rules', hash: '' }))
      .toBe('/dashboard?next=/rules')
  })
})
