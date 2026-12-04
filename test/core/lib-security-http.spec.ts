import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeDisplayImages } from '@/components/display'
import { escapeCsvCell, downloadCsvText } from '@/lib/csv'
import { toAlternateArrayPaths } from '@/lib/form-errors'
import { http } from '@/lib/http'
import { resolveUploadEndpoint } from '@/lib/upload'
import { sanitizeLinkUrl, sanitizeUploadedUrl } from '@/lib/url'
import enUS from '@/locales/en-US'
import zhCN from '@/locales/zh-CN'
import { resolveSafeRedirect } from '@/router/permission'

function collectLeafKeys(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) {
    return prefix ? [prefix] : []
  }
  const keys: string[] = []
  for (const [k, v] of Object.entries(node)) {
    const next = prefix ? `${prefix}.${k}` : k
    keys.push(...collectLeafKeys(v, next))
  }
  return keys.toSorted()
}

describe('Core lib security, error handling, and locale parity', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('blocks control-character protocol-relative URL bypasses and unsafe schemes', () => {
    expect(sanitizeUploadedUrl('/\t/evil.com')).toBe('')
    expect(sanitizeUploadedUrl('/\n/evil.com')).toBe('')
    expect(sanitizeUploadedUrl('javascript:alert(1)')).toBe('')
    expect(sanitizeUploadedUrl('/uploads/file.png')).toBe('/uploads/file.png')

    expect(resolveUploadEndpoint('/\t/evil.com')).toBe('/uploads')
    expect(resolveUploadEndpoint('//evil.com')).toBe('/uploads')

    expect(sanitizeLinkUrl('/\t/evil.com')).toBe('')
    expect(sanitizeLinkUrl('http:relative')).toBe('')
    expect(sanitizeLinkUrl('https://example.com/\tpath')).toBe('https://example.com/path')
    expect(sanitizeLinkUrl('mailto:ops@example.com')).toBe('mailto:ops@example.com')
  })

  it('neutralizes newline and control-prefixed spreadsheet formulas in CSV cells', () => {
    expect(escapeCsvCell('\n=1+1')).toBe('"\'\n=1+1"')
    expect(escapeCsvCell('\tcmd')).toBe("'\tcmd")
    expect(escapeCsvCell('-42.5')).toBe('-42.5')
  })

  it('normalizes mixed array paths in toAlternateArrayPaths', () => {
    expect(toAlternateArrayPaths('items[0].sub.1')).toEqual(['items[0].sub.1', 'items.0.sub.1', 'items[0].sub[1]'])
  })

  it('preserves native AbortError instead of wrapping it as ApiError(500)', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => Promise.reject(new DOMException('Aborted', 'AbortError'))),
    )

    controller.abort()
    await expect(http.get('/orders', { signal: controller.signal, retry: 0 })).rejects.toMatchObject({
      name: 'AbortError',
    })
  })

  it('maintains strict 1:1 leaf key parity between zh-CN and en-US locales', () => {
    expect(collectLeafKeys(zhCN)).toEqual(collectLeafKeys(enUS))
  })

  it('sanitizes image URLs inside display image normalization', () => {
    expect(
      normalizeDisplayImages([
        'javascript:alert(1)',
        '/\t/evil.png',
        '/uploads/banner.png',
        { src: 'https://cdn.example.com/a.webp', alt: 'Banner' },
      ]),
    ).toEqual([
      { src: '/uploads/banner.png', alt: '' },
      { src: 'https://cdn.example.com/a.webp', alt: 'Banner' },
    ])
  })

  it('hardens resolveSafeRedirect against control chars, backslashes, and /login loops', () => {
    expect(resolveSafeRedirect('/orders?page=2')).toBe('/orders?page=2')
    expect(resolveSafeRedirect('/\t/evil.com')).toBe('/')
    expect(resolveSafeRedirect('/\\evil.com')).toBe('/')
    expect(resolveSafeRedirect('/login?redirect=/orders')).toBe('/')
    expect(resolveSafeRedirect('/login#hash')).toBe('/')
  })

  it('defers URL.revokeObjectURL during CSV downloads to support Safari cancellation', () => {
    vi.useFakeTimers()
    try {
      const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv')
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

      downloadCsvText('report.csv', 'a,b\n1,2')
      expect(createSpy).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1000)
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-csv')
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })
})
