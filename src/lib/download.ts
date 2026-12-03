function sanitizeDownloadFilename(raw: string): string | null {
  const leaf = raw
    .replace(/[\r\n\0]/g, '')
    .replace(/^.*[/\\]/, '')
    .replace(/^\.+/, '')
    .trim()
  return leaf.length > 0 && leaf !== '.' ? leaf : null
}

/**
 * 从响应头 `Content-Disposition` 安全提取文件名，支持 RFC 5987 `filename*` 与普通 `filename`。
 */
export function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;\r\n]+)/i.exec(header)
  if (utf8Match?.[1]) {
    try {
      return sanitizeDownloadFilename(decodeURIComponent(utf8Match[1].trim()))
    } catch {
      return sanitizeDownloadFilename(utf8Match[1].trim())
    }
  }

  const basicMatch = /filename\s*=\s*"([^"\r\n]+)"|filename\s*=\s*([^;\r\n]+)/i.exec(header)
  const raw = basicMatch?.[1] ?? basicMatch?.[2]
  return raw ? sanitizeDownloadFilename(raw.trim()) : null
}

/**
 * 将服务端返回的二进制 Blob 安全触发浏览器本地下载（延迟释放 Object URL 以兼容 Safari）。
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') {
    return
  }
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = sanitizeDownloadFilename(filename) ?? 'download'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}

/**
 * 构造符合 RFC 7578 的 `multipart/form-data` 二进制载荷，兼容浏览器及 jsdom/undici 环境上传。
 */
export async function buildMultipartFilePayload(
  file: File,
  fieldName = 'file',
): Promise<{ body: Uint8Array; contentType: string }> {
  const boundary = `----vueadmin${crypto.randomUUID().replace(/-/g, '')}`
  const encoder = new TextEncoder()
  const safeName = (file.name || 'upload.bin').replace(/[\r\n"]/g, '_')
  const safeMime = (file.type || 'application/octet-stream').replace(/[\r\n]/g, '').trim() || 'application/octet-stream'
  const header = encoder.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${safeName}"\r\nContent-Type: ${safeMime}\r\n\r\n`,
  )
  const fileBytes = new Uint8Array(await file.arrayBuffer())
  const footer = encoder.encode(`\r\n--${boundary}--\r\n`)
  const body = new Uint8Array(header.length + fileBytes.length + footer.length)
  body.set(header, 0)
  body.set(fileBytes, header.length)
  body.set(footer, header.length + fileBytes.length)
  return { body, contentType: `multipart/form-data; boundary=${boundary}` }
}
