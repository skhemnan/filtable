import { describe, expect, it } from 'vitest'
import { applyPicks } from './ai'

describe('applyPicks', () => {
  it('moves picked fields to the top in Claude order, named, and clears the rest', () => {
    const fields = [
      { id: '1', title: 'id', selected: false, label: '' },
      { id: '2', title: 'email', selected: true, label: '' },
      { id: '3', title: 'total', selected: false, label: '' },
    ]
    const out = applyPicks(fields, [{ field: 'total', label: 'Total' }, { field: 'id', label: 'Order ID' }])
    expect(out.map(f => [f.title, f.selected, f.label])).toEqual([
      ['total', true, 'Total'],
      ['id', true, 'Order ID'],
      ['email', false, ''],
    ])
  })
})
