import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeDisplayImages } from '@/components/display'
import { downloadXlsxRows, neutralizeFormulaCell } from '@/lib/excel'
import { toAlternateArrayPaths } from '@/lib/form-errors'
import { http } from '@/lib/http'
import { resolveUploadEndpoint } from '@/lib/upload'
import { resolveSafeRedirect, sanitizeLinkUrl, sanitizeUploadedUrl } from '@/lib/url'
import enUS from '../../messages/en-US.json'
import zhCN from '../../messages/zh-CN.json'

function collectMessageKeys(dict: Record<string, string>): string[] {
  return Object.keys(dict)
    .filter((key) => key !== '$schema')
    .toSorted()
}

function extractPlaceholders(text: string): string[] {
  return [...new Set(text.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [])].toSorted()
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

  it('neutralizes newline and control-prefixed spreadsheet formulas in cells', () => {
    expect(neutralizeFormulaCell('\n=1+1')).toBe("'\n=1+1")
    expect(neutralizeFormulaCell('\tcmd')).toBe("'\tcmd")
    expect(neutralizeFormulaCell('-42.5')).toBe('-42.5')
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

  it('maintains strict 1:1 key and placeholder parity between zh-CN and en-US messages', () => {
    const zhKeys = collectMessageKeys(zhCN)
    const enKeys = collectMessageKeys(enUS)
    expect(zhKeys).toEqual(enKeys)

    const zhMap = zhCN as Record<string, string>
    const enMap = enUS as Record<string, string>
    for (const key of zhKeys) {
      expect(zhMap[key]).not.toContain("{'@'}")
      expect(enMap[key]).not.toContain("{'@'}")
      expect(extractPlaceholders(zhMap[key] ?? '')).toEqual(extractPlaceholders(enMap[key] ?? ''))
    }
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
    expect(resolveSafeRedirect('/otp-login?redirect=/orders')).toBe('/')
    expect(resolveSafeRedirect('/otp-login/')).toBe('/')
    expect(resolveSafeRedirect('/login/')).toBe('/')
    expect(resolveSafeRedirect('/forgot-password')).toBe('/')
    expect(resolveSafeRedirect('/forgot-password/')).toBe('/')
  })

  it('defers URL.revokeObjectURL during XLSX downloads to support Safari cancellation', async () => {
    vi.useFakeTimers()
    try {
      const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-xlsx')
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

      await downloadXlsxRows('report.xlsx', {
        sheetName: 'Report',
        columns: [
          { key: 'a', label: 'A' },
          { key: 'b', label: 'B' },
        ],
        rows: [{ a: 1, b: 2 }],
      })
      expect(createSpy).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1000)
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-xlsx')
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })
})
