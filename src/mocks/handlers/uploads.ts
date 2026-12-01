import { http } from 'msw'
import { errorResponse, jsonResponse } from '../middleware'

interface UploadedPayloadMeta {
  name: string
  size: number
  type: string
}

export const MAX_MOCK_UPLOAD_BYTES = 10 * 1024 * 1024

function escapeXmlText(text: string): string {
  return text.replace(/[&<>'"]/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

function buildMockSvgDataUri(fileName: string): string {
  const label = escapeXmlText(fileName.slice(0, 28) || 'image')
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">',
    '<rect width="320" height="180" rx="12" fill="#f1f5f9"/>',
    '<rect x="12" y="12" width="296" height="156" rx="8" fill="#ffffff" stroke="#cbd5e1"/>',
    `<text x="160" y="96" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="#475569">${label}</text>`,
    '</svg>',
  ].join('')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function pickUploadedFileMeta(formData: FormData): UploadedPayloadMeta | null {
  for (const [, value] of formData.entries()) {
    if (typeof value === 'object' && value !== null && 'size' in value) {
      const candidate = value as { name?: unknown; size?: unknown; type?: unknown }
      const size = Number(candidate.size ?? 0)
      return {
        name: typeof candidate.name === 'string' && candidate.name ? candidate.name : 'upload.bin',
        size: Number.isFinite(size) ? size : 0,
        type:
          typeof candidate.type === 'string' && candidate.type
            ? candidate.type
            : 'application/octet-stream',
      }
    }
  }
  return null
}

function parseMultipartHeaderFallback(rawBody: string): UploadedPayloadMeta | null {
  const partMatch =
    /Content-Disposition:\s*form-data;[^\r\n]*filename="([^"]+)"[^\r\n]*\r\n(?:Content-Type:\s*([^\r\n]+)\r\n)?\r\n([\s\S]*?)\r\n--/i.exec(
      rawBody,
    )
  if (!partMatch) return null
  return {
    name: partMatch[1] || 'upload.bin',
    size: (partMatch[3] ?? '').length,
    type: partMatch[2]?.trim() || 'application/octet-stream',
  }
}

async function extractUploadMeta(request: Request): Promise<UploadedPayloadMeta | null> {
  try {
    const formData = await request.clone().formData()
    return pickUploadedFileMeta(formData)
  } catch {
    const text = await request.text().catch(() => '')
    return parseMultipartHeaderFallback(text)
  }
}

export const uploadHandlers = [
  // Demo upload endpoint intentionally stays public so standalone editor/uploader tests can exercise uploads without signing in.
  http.post('/v1/uploads', async ({ request }) => {
    const meta = await extractUploadMeta(request)
    if (!meta) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Upload payload validation failed.', request, {
        file: ['Missing file field in upload request.'],
      })
    }

    if (meta.size > MAX_MOCK_UPLOAD_BYTES) {
      return errorResponse(413, 'REQUEST_TOO_LARGE', 'Uploaded file exceeds size limit.', request, {
        file: [`File size must not exceed ${MAX_MOCK_UPLOAD_BYTES} bytes.`],
      })
    }

    const id = `upl_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
    const url = meta.type.startsWith('image/')
      ? buildMockSvgDataUri(meta.name)
      : `/mock-uploads/${id}/${encodeURIComponent(meta.name)}`

    return jsonResponse(
      {
        id,
        name: meta.name,
        size: meta.size,
        type: meta.type,
        url,
      },
      201,
      request,
    )
  }),
]
