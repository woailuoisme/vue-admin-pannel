import { FetchError, ofetch, type FetchOptions } from 'ofetch'
import type { ApiErrorPayload, ListQueryParams } from './api-types'
import { ApiError } from './api-error'
import { diffMilliseconds } from './date'
import { parseContentDispositionFilename } from './download'
import { buildQueryString } from './query-params'

export interface HttpAuthHandlers {
  getAccessToken: () => string | null
  refreshToken: () => Promise<string | null>
  onAuthFailure: () => void
  onForbidden?: (error: ApiError, context?: { skipPermissionsSync?: boolean }) => void
  onPermissionsVersion?: (version: string) => void
}

let authHandlers: HttpAuthHandlers | null = null
let activeRefreshPromise: Promise<string | null> | null = null

export function registerHttpAuthHandlers(handlers: HttpAuthHandlers): void {
  authHandlers = handlers
}

/** 构造统一鉴权与追踪请求头，供 ofetch 与 Uppy 上传共享 */
export function buildApiRequestHeaders(
  options: { customHeaders?: HeadersInit; idempotencyKey?: string; skipAuth?: boolean } = {},
): Headers {
  const headers = new Headers(options.customHeaders)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }
  if (!headers.has('x-request-id')) {
    headers.set('x-request-id', generateRequestId())
  }
  if (options.idempotencyKey && !headers.has('Idempotency-Key')) {
    headers.set('Idempotency-Key', options.idempotencyKey)
  }
  if (!options.skipAuth) {
    const token = authHandlers?.getAccessToken()
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }
  return headers
}

/** 单飞刷新访问令牌，供 HTTP 重试与文件上传共享 */
export function refreshAuthToken(): Promise<string | null> {
  return runSingleFlightRefresh()
}

export interface RequestOptions<R extends 'json' | 'blob' = 'json'> extends Omit<
  FetchOptions<R>,
  'body' | 'method' | 'query' | 'responseType'
> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: ListQueryParams
  idempotencyKey?: string
  skipAuth?: boolean
  skipAuthRefresh?: boolean
  skipPermissionsSync?: boolean
}

export interface DownloadResponse {
  blob: Blob
  filename: string | null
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

async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof ApiError) {
    return error
  }
  if (error instanceof FetchError) {
    const status = error.status ?? 500
    const requestId = error.response?.headers.get('x-request-id') ?? undefined
    const retryAfterHeader = error.response?.headers.get('Retry-After')
    const parsedRetryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined
    let data = (error.data ?? {}) as Partial<ApiErrorPayload>
    if (typeof Blob !== 'undefined' && error.data instanceof Blob) {
      try {
        const text = await error.data.text()
        const parsed = JSON.parse(text) as unknown
        if (parsed && typeof parsed === 'object') {
          data = parsed as Partial<ApiErrorPayload>
        }
      } catch {
        // 非 JSON 错误体保持默认 HTTP 错误兜底
      }
    }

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
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json')
    }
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

function handleTerminalApiError(error: ApiError, allowAuthFailure: boolean, skipPermissionsSync = false): void {
  if (allowAuthFailure && error.isUnauthorized) {
    authHandlers?.onAuthFailure()
  } else if (error.isForbidden) {
    authHandlers?.onForbidden?.(error, { skipPermissionsSync })
  }
}

function invokeCallerOnResponse<R extends 'json' | 'blob'>(
  callerOnResponse: RequestOptions<R>['onResponse'],
  ctx: Parameters<Extract<NonNullable<RequestOptions<R>['onResponse']>, (...args: never[]) => unknown>>[0],
) {
  if (typeof callerOnResponse === 'function') {
    return callerOnResponse(ctx)
  }
  if (Array.isArray(callerOnResponse)) {
    return Promise.all(callerOnResponse.map((fn) => fn(ctx))).then(() => undefined)
  }
  return undefined
}

function handlePermissionsVersionHeader(response: Response, skipPermissionsSync: boolean): void {
  if (skipPermissionsSync || response.status === 401) return
  const version = response.headers.get('X-Permissions-Version')
  if (version) {
    authHandlers?.onPermissionsVersion?.(version)
  }
}

async function executeWithAuthAndRetry<T, R extends 'json' | 'blob' = 'json'>(
  runner: (headers: Headers) => Promise<T>,
  options: Pick<
    RequestOptions<R>,
    'method' | 'idempotencyKey' | 'skipAuth' | 'skipAuthRefresh' | 'skipPermissionsSync' | 'headers'
  >,
): Promise<T> {
  const {
    method = 'GET',
    idempotencyKey,
    skipAuth = false,
    skipAuthRefresh = false,
    skipPermissionsSync = false,
    headers: customHeaders,
  } = options
  const stableIdempotencyKey = idempotencyKey ?? (MUTATION_METHODS.has(method) ? crypto.randomUUID() : undefined)

  const buildAuthHeaders = (): Headers =>
    buildApiRequestHeaders({
      customHeaders,
      idempotencyKey: stableIdempotencyKey,
      skipAuth,
    })

  try {
    return await runner(buildAuthHeaders())
  } catch (error) {
    const abortError = extractAbortError(error)
    if (abortError) {
      throw abortError
    }

    const initialError = await toApiError(error)

    if (initialError.isUnauthorized && !skipAuth && !skipAuthRefresh && authHandlers) {
      const nextToken = await runSingleFlightRefresh()
      if (nextToken) {
        try {
          return await runner(buildAuthHeaders())
        } catch (retryError) {
          const retryAbort = extractAbortError(retryError)
          if (retryAbort) {
            throw retryAbort
          }
          const finalError = await toApiError(retryError)
          handleTerminalApiError(finalError, true, skipPermissionsSync)
          throw finalError
        }
      }
      authHandlers.onAuthFailure()
    } else {
      handleTerminalApiError(initialError, false, skipPermissionsSync)
    }

    throw initialError
  }
}

function buildRetryOptions(method: NonNullable<RequestOptions['method']>) {
  let retryAttempt = 0
  return {
    retry: MUTATION_METHODS.has(method) ? 1 : 2,
    retryDelay: (context: { response?: Response }) => {
      const delay = computeRetryDelay(retryAttempt, context.response?.headers.get('Retry-After') ?? null)
      retryAttempt += 1
      return delay
    },
  }
}

function prepareRequest<R extends 'json' | 'blob'>(path: string, options: RequestOptions<R>) {
  const {
    method = 'GET',
    body,
    query,
    idempotencyKey,
    skipAuth = false,
    skipAuthRefresh = false,
    skipPermissionsSync = false,
    headers: customHeaders,
    ...restOptions
  } = options

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return {
    url: `${normalizedPath}${buildQueryString(query)}`,
    method,
    body,
    restOptions,
    authOptions: { method, idempotencyKey, skipAuth, skipAuthRefresh, skipPermissionsSync, headers: customHeaders },
  }
}

export async function httpRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { url, method, body, restOptions, authOptions } = prepareRequest(path, options)
  const callerOnResponse = restOptions.onResponse

  return executeWithAuthAndRetry(
    (headers) =>
      apiFetch<T>(url, {
        ...buildRetryOptions(method),
        ...restOptions,
        method,
        body: body as FetchOptions<'json'>['body'],
        headers,
        onResponse(ctx) {
          handlePermissionsVersionHeader(ctx.response, authOptions.skipPermissionsSync)
          return invokeCallerOnResponse(callerOnResponse, ctx)
        },
      }),
    authOptions,
  )
}

export async function httpDownload(path: string, options: RequestOptions<'blob'> = {}): Promise<DownloadResponse> {
  const { url, method, body, restOptions, authOptions } = prepareRequest(path, options)

  return executeWithAuthAndRetry(async (headers) => {
    headers.set('Accept', '*/*')
    let contentDisposition: string | null = null
    const callerOnResponse = restOptions.onResponse
    const blob = await apiFetch<Blob, 'blob'>(url, {
      ...buildRetryOptions(method),
      ...restOptions,
      method,
      body: body as FetchOptions<'blob'>['body'],
      headers,
      responseType: 'blob',
      onResponse(ctx) {
        handlePermissionsVersionHeader(ctx.response, authOptions.skipPermissionsSync)
        contentDisposition = ctx.response.headers.get('content-disposition')
        return invokeCallerOnResponse(callerOnResponse, ctx)
      },
    })
    return {
      blob,
      filename: parseContentDispositionFilename(contentDisposition),
    }
  }, authOptions)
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
  download: (path: string, options?: RequestOptions<'blob'>) => httpDownload(path, options),
}
