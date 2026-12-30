import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import { columnName, toXLSX, xmlText } from './xlsx'
import { loadRecipes, makeRecipe, recipeFromHash, saveRecipes, scrubUrl, shareLink } from './recipes'

describe('xlsx', () => {
  it('names columns like a spreadsheet', () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA'])
  })
  it('escapes XML and drops characters XML cannot hold', () => {
    expect(xmlText('a<b & "c"\u0001')).toBe('a&lt;b &amp; &quot;c&quot;')
  })
  it('writes a workbook with typed cells and a bold header', async () => {
    const blob = toXLSX([{ id: 1, ok: true, name: '=cmd' }], [{ field: 'id', label: 'ID' }, 'ok', 'name'])
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    expect(Object.keys(files).sort()).toEqual([
      '[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml',
    ])
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml'])
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">ID</t></is></c>')
    expect(sheet).toContain('<c r="A2"><v>1</v></c>')
    expect(sheet).toContain('<c r="B2" t="b"><v>1</v></c>')
    expect(sheet).toContain('<t xml:space="preserve">=cmd</t>') // inline text, never a formula
  })
})

describe('recipes', () => {
  const form = {
    url: 'https://api.example.com/orders?status=paid&api_key=SECRET&my_key=SECRET2',
    auth: { type: 'query', name: 'my_key', value: 'SECRET2' },
    pagination: { mode: 'auto', maxPages: 5, pageParam: 'page' },
  }

  it('removes secrets from the saved URL and auth', () => {
    const { recipe, removed } = makeRecipe({ name: 'Paid orders', form, recordsPath: 'data', columns: [{ field: 'id', label: 'ID' }] })
    expect(recipe.url).toBe('https://api.example.com/orders?status=paid')
    expect(removed).toEqual(['api_key', 'my_key'])
    expect(JSON.stringify(recipe)).not.toContain('SECRET')
    expect(recipe.auth).toEqual({ type: 'query', name: 'my_key' })
  })

  it('round-trips through a share link without leaking secrets', () => {
    const { recipe } = makeRecipe({ name: 'x', form, recordsPath: 'data', columns: [{ field: 'id', label: 'ID' }] })
    const link = shareLink(recipe, 'https://saahil.me/filtable/')
    expect(link).not.toContain('SECRET')
    const back = recipeFromHash(new URL(link).hash)
    expect(back.url).toBe(recipe.url)
    expect(back.columns).toEqual(recipe.columns)
    expect(recipeFromHash('#recipe=not-json')).toBeNull()
  })

  it('stores and reads recipes, ignoring junk', () => {
    const store = new Map()
    const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
    saveRecipes([{ url: 'https://a.co', columns: [{ field: 'id' }] }, { nope: 1 }], storage)
    expect(loadRecipes(storage)).toHaveLength(1)
    expect(scrubUrl('not a url').url).toBe('not a url')
  })
})
