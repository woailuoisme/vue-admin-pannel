import { http } from 'msw'
import { addMinutes, getUnixTime } from 'date-fns'
import { z } from 'zod'
import { errorResponse, jsonResponse, parseBodyWithZod, requireAuth } from '../middleware'

const subscriptionTokenSchema = z.object({
  channel: z.string().trim().min(1, '频道名称不能为空').max(128, '频道名称过长'),
})

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

/** 使用标准 WebCrypto API 签发 Centrifugo 兼容的 HS256 JWT */
export async function signHs256Jwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const headerSegment = toBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const payloadSegment = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const signingInput = `${headerSegment}.${payloadSegment}`

  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput))
  return `${signingInput}.${toBase64Url(new Uint8Array(signature))}`
}

function resolveSigningSecret(): string {
  return import.meta.env.VITE_CENTRIFUGO_DEV_SECRET?.trim() || 'vue-admin-dev-fallback-secret'
}

export const realtimeHandlers = [
  http.post('/v1/realtime/token', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }

    const expiresAtDate = addMinutes(new Date(), 15)
    const expSeconds = getUnixTime(expiresAtDate)
    const token = await signHs256Jwt(
      {
        sub: auth.user.id,
        exp: expSeconds,
        info: {
          name: auth.user.name,
          role: auth.user.role,
        },
      },
      resolveSigningSecret(),
    )

    return jsonResponse(
      {
        token,
        expiresAt: expiresAtDate.toISOString(),
      },
      200,
      request,
    )
  }),

  http.post('/v1/realtime/subscription-token', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }

    const parsed = await parseBodyWithZod(request, subscriptionTokenSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const channel = parsed.data.channel
    if (channel.startsWith('notifications#')) {
      const targetUserId = channel.slice('notifications#'.length)
      if (targetUserId !== auth.user.id && auth.user.role !== 'admin') {
        return errorResponse(403, 'FORBIDDEN', '无权订阅其他用户的通知频道', request)
      }
    }

    const expiresAtDate = addMinutes(new Date(), 15)
    const expSeconds = getUnixTime(expiresAtDate)
    const token = await signHs256Jwt(
      {
        sub: auth.user.id,
        channel: parsed.data.channel,
        exp: expSeconds,
      },
      resolveSigningSecret(),
    )

    return jsonResponse(
      {
        token,
        channel: parsed.data.channel,
        expiresAt: expiresAtDate.toISOString(),
      },
      200,
      request,
    )
  }),
]
