const SAFE_RASTER_DATA_URI_RE = /^data:image\/(png|jpe?g|gif|webp);base64,/i
const SAFE_SVG_UTF8_DATA_URI_RE = /^data:image\/svg\+xml;charset=utf-8,([A-Za-z0-9%._~-]+)$/i
const UNSAFE_SVG_CONTENT_RE = /<script|<foreignObject|javascript:|data:text\/html|\bon[a-z]+\s*=/i
const SAFE_HTTP_URL_RE = /^https?:\/\//i
const SAFE_LINK_SCHEME_RE = /^(https?:\/\/|mailto:|tel:)/i

export function compactUrlString(rawUrl: string): string {
  let out = ''
  for (const ch of rawUrl) {
    if (ch.charCodeAt(0) > 0x20) {
      out += ch
    }
  }
  return out
}

function isSafeInlineSvgDataUri(compactUrl: string): boolean {
  const match = SAFE_SVG_UTF8_DATA_URI_RE.exec(compactUrl)
  if (!match) return false
  try {
    const decoded = decodeURIComponent(match[1] ?? '')
    return decoded.startsWith('<svg') && !UNSAFE_SVG_CONTENT_RE.test(decoded)
  } catch {
    return false
  }
}

export function sanitizeUploadedUrl(rawUrl: string, options: { allowBase64?: boolean } = {}): string {
  const compactUrl = compactUrlString(rawUrl.trim())
  if (!compactUrl) return ''
  const allowBase64 = options.allowBase64 ?? true
  if (
    SAFE_HTTP_URL_RE.test(compactUrl) ||
    compactUrl.toLowerCase().startsWith('blob:') ||
    (allowBase64 && SAFE_RASTER_DATA_URI_RE.test(compactUrl)) ||
    isSafeInlineSvgDataUri(compactUrl) ||
    (compactUrl.startsWith('/') && !compactUrl.startsWith('//'))
  ) {
    return compactUrl
  }
  return ''
}

export function isSafeLinkUrl(rawUrl: string): boolean {
  const compactUrl = compactUrlString(rawUrl)
  if (!compactUrl) return false
  return (
    compactUrl.startsWith('#') ||
    (compactUrl.startsWith('/') && !compactUrl.startsWith('//')) ||
    SAFE_LINK_SCHEME_RE.test(compactUrl)
  )
}

export function sanitizeLinkUrl(rawUrl: string): string {
  const compactUrl = compactUrlString(rawUrl.trim())
  if (!compactUrl) return ''
  return isSafeLinkUrl(compactUrl) ? compactUrl : ''
}

const AUTH_REDIRECT_LOOP_RE = /^\/(?:login|otp-login|forgot-password)(?:\/|[?#]|$)/

/** 校验并归一化站内重定向路径，防御协议相对地址、反斜杠与认证页自循环 */
export function resolveSafeRedirect(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback
  const normalized = compactUrlString(raw.trim())
  if (!normalized.startsWith('/') || normalized.startsWith('//') || normalized.startsWith('/\\')) {
    return fallback
  }
  return AUTH_REDIRECT_LOOP_RE.test(normalized) ? fallback : normalized
}
