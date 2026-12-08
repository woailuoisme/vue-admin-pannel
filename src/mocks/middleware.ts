import { HttpResponse, type JsonBodyType } from 'msw'
import type { z } from 'zod'
import { ensureSeeded, usersCollection, type UserRecord } from './db'
import { QueryBadRequestError } from './query-engine'

interface TokenEntry {
  userId: string
  expiresAt: number
}

interface IdempotencyEntry {
  status: number
  body: unknown
  expiresAt: number
}

const ACCESS_TTL_MS = 15 * 60 * 1000
const IDEMPOTENCY_TTL_MS = 30 * 60 * 1000
const REFRESH_STORAGE_KEY = 'vue-admin:mock-refresh-user'

const activeTokens = new Map<string, TokenEntry>()
const idempotencyCache = new Map<string, IdempotencyEntry>()
const inFlightIdempotency = new Map<string, Promise<{ status: number; body: unknown }>>()

export function issueAccessToken(userId: string, ttlMs = ACCESS_TTL_MS): string {
  const token = `atk_${crypto.randomUUID().replace(/-/g, '')}`
  activeTokens.set(token, {
    userId,
    expiresAt: Date.now() + ttlMs,
  })
  return token
}

export function revokeAccessToken(token: string): void {
  activeTokens.delete(token)
}

export function setRefreshSessionUser(userId: string | null, persistent = false): void {
  if (!userId) {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(REFRESH_STORAGE_KEY)
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(REFRESH_STORAGE_KEY)
    }
    inMemoryRefreshUserId = null
    return
  }

  if (persistent) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(REFRESH_STORAGE_KEY, userId)
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(REFRESH_STORAGE_KEY)
    }
  } else {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(REFRESH_STORAGE_KEY, userId)
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(REFRESH_STORAGE_KEY)
    }
  }
  inMemoryRefreshUserId = userId
}

let inMemoryRefreshUserId: string | null = null

export function getRefreshSessionUserId(): string | null {
  if (inMemoryRefreshUserId) {
    return inMemoryRefreshUserId
  }
  if (typeof sessionStorage !== 'undefined') {
    const sessionUserId = sessionStorage.getItem(REFRESH_STORAGE_KEY)
    if (sessionUserId) {
      return sessionUserId
    }
  }
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(REFRESH_STORAGE_KEY)
  }
  return null
}

export function sanitizeUser(user: UserRecord): Omit<UserRecord, 'password' | 'updatedAt'> {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  }
}

export function getRequestId(request: Request): string {
  return request.headers.get('x-request-id') ?? `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

export function jsonResponse(
  data: unknown,
  status: number,
  request: Request,
  extraHeaders?: Record<string, string>,
): HttpResponse<JsonBodyType> {
  const headers = {
    'x-request-id': getRequestId(request),
    ...extraHeaders,
  }
  if (status === 204) {
    return new HttpResponse(null, {
      status: 204,
      headers,
    })
  }
  return HttpResponse.json(data as JsonBodyType, {
    status,
    headers,
  })
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  request: Request,
  errors?: Record<string, string[]>,
  extraHeaders?: Record<string, string>,
): HttpResponse<JsonBodyType> {
  return jsonResponse(errors ? { code, message, errors } : { code, message }, status, request, extraHeaders)
}

export async function requireAuth(
  request: Request,
): Promise<{ user: UserRecord; token: string } | HttpResponse<JsonBodyType>> {
  await ensureSeeded()
  const authHeader = request.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return errorResponse(401, 'AUTH_TOKEN_MISSING', 'Missing Bearer access token.', request)
  }
  const token = authHeader.slice('Bearer '.length).trim()
  const entry = activeTokens.get(token)
  if (!entry || entry.expiresAt <= Date.now()) {
    activeTokens.delete(token)
    return errorResponse(401, 'AUTH_TOKEN_INVALID', 'Access token is invalid or has expired.', request)
  }
  const user = usersCollection.findFirst((q) => q.where({ id: entry.userId }))
  if (!user || user.status === 'banned') {
    return errorResponse(401, 'AUTH_USER_DISABLED', 'User account is disabled.', request)
  }
  return { user, token }
}

export function requireAdmin(user: UserRecord, request: Request): HttpResponse<JsonBodyType> | null {
  if (user.role !== 'admin') {
    return errorResponse(403, 'FORBIDDEN', '当前账号为只读观察员 (viewer)，无权执行变更操作。', request)
  }
  return null
}

export async function parseBodyWithZod<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<{ ok: true; data: z.infer<Schema> } | { ok: false; response: HttpResponse<JsonBodyType> }> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return {
      ok: false,
      response: errorResponse(400, 'BAD_REQUEST', 'Invalid JSON request body.', request),
    }
  }

  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const errors: Record<string, string[]> = {}
    for (const issue of parsed.error.issues) {
      const fieldKey = issue.path.length > 0 ? issue.path.join('.') : '_root'
      errors[fieldKey] ??= []
      errors[fieldKey].push(issue.message)
    }
    return {
      ok: false,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, errors),
    }
  }

  return { ok: true, data: parsed.data }
}

export async function withIdempotency(
  request: Request,
  scope: string,
  execute: () => Promise<{ status: number; body: unknown }>,
): Promise<HttpResponse<JsonBodyType>> {
  const key = request.headers.get('Idempotency-Key')
  if (!key) {
    const result = await execute()
    return jsonResponse(result.body, result.status, request)
  }

  if (key.length !== 36) {
    return errorResponse(400, 'BAD_REQUEST', 'Idempotency-Key must be a 36-character UUID.', request)
  }

  const cacheKey = `${scope}:${request.method}:${new URL(request.url).pathname}:${key}`
  const existing = idempotencyCache.get(cacheKey)
  if (existing && existing.expiresAt > Date.now()) {
    return jsonResponse(existing.body, existing.status, request)
  }

  let pending = inFlightIdempotency.get(cacheKey)
  if (!pending) {
    pending = execute()
      .then((result) => {
        if (result.status < 400) {
          idempotencyCache.set(cacheKey, {
            status: result.status,
            body: result.body,
            expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
          })
        }
        return result
      })
      .finally(() => {
        inFlightIdempotency.delete(cacheKey)
      })
    inFlightIdempotency.set(cacheKey, pending)
  }

  const result = await pending
  return jsonResponse(result.body, result.status, request)
}

export function handleQueryError(error: unknown, request: Request): HttpResponse<JsonBodyType> {
  if (error instanceof QueryBadRequestError) {
    return errorResponse(400, error.code, error.message, request)
  }
  return errorResponse(500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred', request)
}

export function clearIdempotencyCache(): void {
  idempotencyCache.clear()
  inFlightIdempotency.clear()
}

export function resetAuthAndIdempotencyState(): void {
  activeTokens.clear()
  clearIdempotencyCache()
  setRefreshSessionUser(null)
}
