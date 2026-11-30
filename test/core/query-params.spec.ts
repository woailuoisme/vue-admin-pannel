import { describe, expect, it } from 'vitest'
import { centsToDecimalString, decimalStringToCents } from '@/lib/format'
import { buildQueryString } from '@/lib/query-params'

describe('buildQueryString (api.md §6)', () => {
  it('serializes pagination, search, sort, filters, include, and sparse fields', () => {
    const qs = buildQueryString({
      page: 2,
      pageSize: 20,
      search: '  keyboard ',
      sort: ['-createdAt', 'id'],
      filter: {
        status: ['active', 'draft'],
        priceCents: '>=5000',
        empty: '',
        skipped: undefined,
        cleared: null,
      },
      include: ['category'],
      fields: {
        products: ['id', 'sku', 'name'],
      },
    })

    const params = new URLSearchParams(qs)
    expect(params.get('page')).toBe('2')
    expect(params.get('pageSize')).toBe('20')
    expect(params.get('search')).toBe('keyboard')
    expect(params.get('sort')).toBe('-createdAt,id')
    expect(params.get('filter[status]')).toBe('active,draft')
    expect(params.get('filter[priceCents]')).toBe('>=5000')
    expect(params.has('filter[empty]')).toBe(false)
    expect(params.has('filter[skipped]')).toBe(false)
    expect(params.has('filter[cleared]')).toBe(false)
    expect(params.get('include')).toBe('category')
    expect(params.get('fields[products]')).toBe('id,sku,name')
  })

  it('returns empty string when params are empty', () => {
    expect(buildQueryString()).toBe('')
    expect(buildQueryString({ search: '   ', filter: { status: '' } })).toBe('')
  })
})

describe('currency cents helpers (api.md §2.2)', () => {
  it('converts decimal yuan strings to integer cents without float drift', () => {
    expect(decimalStringToCents('19.90')).toBe(1990)
    expect(decimalStringToCents('899')).toBe(89900)
    expect(decimalStringToCents('0.05')).toBe(5)
    expect(Number.isNaN(decimalStringToCents('12.345'))).toBe(true)
  })

  it('formats integer cents to two-decimal strings', () => {
    expect(centsToDecimalString(1990)).toBe('19.90')
    expect(centsToDecimalString(5)).toBe('0.05')
    expect(centsToDecimalString(0)).toBe('0.00')
  })
})
