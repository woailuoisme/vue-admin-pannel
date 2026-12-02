import { FetchError, ofetch, type FetchOptions } from 'ofetch'
import type { ApiErrorPayload, ListQueryParams } from './api-types'
import { ApiError } from './api-error'
import { diffMilliseconds } from './date'
import { buildQueryString } from './query-params'

export interface HttpAuthHandlers {
  getAccessToken: () => string | null
  refreshToken: () => Promise<string | null>
  onAuthFailure: () => void
  onForbidden?: (error: ApiError) => void
}

let authHandlers: HttpAuthHandlers | null = null
let activeRefreshPromise: Promise<string | null> | null = null

export function registerHttpAuthHandlers(handlers: HttpAuthHandlers): void {
  authHandlers = handlers
}

/** 读取当前鉴权令牌，供上传等非 ofetch 请求复用同一鉴权来源 */
export function getAuthAccessToken(): string | null {
  return authHandlers?.getAccessToken() ?? null
}

export interface RequestOptions extends Omit<FetchOptions<'json'>, 'body' | 'method' | 'query'> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: ListQueryParams
  idempotencyKey?: string
  skipAuth?: boolean
  skipAuthRefresh?: boolean
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/v1'
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function getApiBaseUrl(): string {
  return API_BASE_URL.replace(/\/+$/, '')
}

export function generateRequestId(): string {
  return `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function isAbortErrorObject(value: unknown): value is Error {
  return typeof value === 'object' && value !== null && (value as { name?: unknown }).name === 'AbortError'
}

function extractAbortError(error: unknown): Error | null {
  if (isAbortErrorObject(error)) {
    return error
  }
  if (typeof error === 'object' && error !== null && 'cause' in error) {
    const cause = (error as { cause?: unknown }).cause
    if (isAbortErrorObject(cause)) {
      return cause
    }
  }
  return null
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error
  }
  if (error instanceof FetchError) {
    const status = error.status ?? 500
    const requestId = error.response?.headers.get('x-request-id') ?? undefined
    const retryAfterHeader = error.response?.headers.get('Retry-After')
    const parsedRetryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined
    const data = (error.data ?? {}) as Partial<ApiErrorPayload>

    return new ApiError(
      status,
      {
        code: data.code ?? `HTTP_${status}`,
        message: data.message ?? (error.statusMessage || error.message || 'Request failed'),
        errors: data.errors,
      },
      requestId,
      Number.isFinite(parsedRetryAfter) ? parsedRetryAfter : undefined,
    )
  }
  return new ApiError(500, {
    code: 'INTERNAL_SERVER_ERROR',
    message: error instanceof Error ? error.message : 'Request failed',
  })
}

async function runSingleFlightRefresh(): Promise<string | null> {
  if (!authHandlers) {
    return null
  }
  if (!activeRefreshPromise) {
    activeRefreshPromise = authHandlers.refreshToken().finally(() => {
      activeRefreshPromise = null
    })
  }
  return activeRefreshPromise
}

const apiFetch = ofetch.create({
  baseURL: API_BASE_URL,
  retryStatusCodes: [408, 425, 429, 500, 502, 503, 504],
  onRequest({ options }) {
    const headers = new Headers(options.headers)
    headers.set('Accept', 'application/json')
    if (!headers.has('x-request-id')) {
      headers.set('x-request-id', generateRequestId())
    }
    options.headers = headers
  },
})

function computeRetryDelay(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader)
    if (Number.isFinite(seconds) && seconds > 0) {
      return seconds * 1000
    }
    const diff = diffMilliseconds(retryAfterHeader, new Date())
    if (diff !== null) {
      return Math.max(0, diff)
    }
  }
  const base = 250 * 2 ** Math.min(attempt, 4)
  const jitter = Math.floor(Math.random() * 250)
  return base + jitter
}

export async function httpRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    query,
    idempotencyKey,
    skipAuth = false,
    skipAuthRefresh = false,
    headers: customHeaders,
    ...restOptions
  } = options

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${normalizedPath}${buildQueryString(query)}`
  const stableIdempotencyKey = idempotencyKey ?? (MUTATION_METHODS.has(method) ? crypto.randomUUID() : undefined)

  const buildFetchOptions = (): FetchOptions<'json'> => {
    let retryAttempt = 0
    const defaultRetry = MUTATION_METHODS.has(method) ? 1 : 2
    const headers = new Headers(customHeaders)
    if (stableIdempotencyKey && !headers.has('Idempotency-Key')) {
      headers.set('Idempotency-Key', stableIdempotencyKey)
    }
    if (!skipAuth) {
      const token = authHandlers?.getAccessToken()
      if (token) {
        headers.set('Authorization', `Bearer ${token}`)
      }
    }
    return {
      retry: defaultRetry,
      retryDelay: (context) => {
        const delay = computeRetryDelay(retryAttempt, context.response?.headers.get('Retry-After') ?? null)
        retryAttempt += 1
        return delay
      },
      ...restOptions,
      method,
      body: body as FetchOptions<'json'>['body'],
      headers,
    }
  }

  try {
    return await apiFetch<T>(url, buildFetchOptions())
  } catch (error) {
    const abortError = extractAbortError(error)
    if (abortError) {
      throw abortError
    }

    const initialError = toApiError(error)

    if (initialError.isUnauthorized && !skipAuth && !skipAuthRefresh && authHandlers) {
      const nextToken = await runSingleFlightRefresh()
      if (nextToken) {
        try {
          return await apiFetch<T>(url, buildFetchOptions())
        } catch (retryError) {
          const retryAbort = extractAbortError(retryError)
          if (retryAbort) {
            throw retryAbort
          }
          const finalError = toApiError(retryError)
          if (finalError.isUnauthorized) {
            authHandlers.onAuthFailure()
          } else if (finalError.isForbidden) {
            authHandlers.onForbidden?.(finalError)
          }
          throw finalError
        }
      }
      authHandlers.onAuthFailure()
    }

    if (initialError.isForbidden) {
      authHandlers?.onForbidden?.(initialError)
    }

    throw initialError
  }
}

export const http = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: RequestOptions['body'], options?: Omit<RequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: RequestOptions['body'], options?: Omit<RequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: RequestOptions['body'], options?: Omit<RequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    httpRequest<T>(path, { ...options, method: 'DELETE' }),
}
