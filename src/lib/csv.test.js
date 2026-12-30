import { describe, expect, it } from 'vitest'
import { collectFields, escapeCell, findRecords, flattenRecord, toCSV, toFieldPath, toTSV } from './csv'

describe('toFieldPath', () => {
  it('turns numeric segments into brackets, including multi-digit ones', () => {
    expect(toFieldPath('items.0.name')).toBe('items[0].name')
    expect(toFieldPath('items.12.name')).toBe('items[12].name')
    expect(toFieldPath('tags.3')).toBe('tags[3]')
    expect(toFieldPath('address.zip')).toBe('address.zip')
  })
})

describe('findRecords', () => {
  it('uses a top-level array', () => {
    expect(findRecords([{ a: 1 }, { a: 2 }])).toHaveLength(2)
  })
  it('uses the first nested array of objects', () => {
    expect(findRecords({ meta: { page: 1 }, ids: [1, 2], data: [{ a: 1 }] })).toEqual([{ a: 1 }])
  })
  it('treats a single object as one record', () => {
    expect(findRecords({ id: 7, name: 'x' })).toEqual([{ id: 7, name: 'x' }])
  })
  it('returns nothing for primitives', () => {
    expect(findRecords('nope')).toEqual([])
  })
})

describe('collectFields', () => {
  it('includes fields that only appear in later rows', () => {
    const rows = [{ id: 1 }, { id: 2, email: 'a@b.co' }].map(flattenRecord)
    expect(collectFields(rows)).toEqual(['id', 'email'])
  })
})

describe('escapeCell', () => {
  it('doubles quotes instead of backslash-escaping them', () => {
    expect(escapeCell('say "hi"')).toBe('"say ""hi"""')
  })
  it('quotes commas and line breaks', () => {
    expect(escapeCell('a,b')).toBe('"a,b"')
    expect(escapeCell('a\nb')).toBe('"a\nb"')
  })
  it('leaves # alone and plain text unquoted', () => {
    expect(escapeCell('#42')).toBe('#42')
  })
  it('writes missing values as empty cells', () => {
    expect(escapeCell(undefined)).toBe('')
    expect(escapeCell(null)).toBe('')
  })
  it('guards formula-looking text but keeps negative numbers', () => {
    expect(escapeCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(escapeCell(-5)).toBe('-5')
    expect(escapeCell('-3.5')).toBe('-3.5')
  })
})

describe('toCSV', () => {
  it('builds a header and rows in field order with empty cells for gaps', () => {
    const rows = [{ id: 1, user: { name: 'Ann' } }, { id: 2 }].map(flattenRecord)
    expect(toCSV(rows, ['user.name', 'id'])).toBe('user.name,id\r\nAnn,1\r\n,2')
  })
})

describe('column labels and TSV', () => {
  const rows = [{ id: 1, note: 'a\tb\nc' }].map(flattenRecord)
  it('renames columns in the header', () => {
    expect(toCSV(rows, [{ field: 'id', label: 'Order ID' }])).toBe('Order ID\r\n1')
  })
  it('keeps each record on one TSV row', () => {
    expect(toTSV(rows, ['id', 'note'])).toBe('id\tnote\n1\ta b c')
  })
})
