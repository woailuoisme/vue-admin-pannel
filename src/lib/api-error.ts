import type { ApiErrorPayload } from './api-types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string
  readonly errors?: Record<string, string[]>
  readonly retryAfter?: number

  constructor(status: number, payload: ApiErrorPayload, requestId?: string, retryAfter?: number) {
    super(payload.message)
    this.name = 'ApiError'
    this.status = status
    this.code = payload.code
    this.requestId = requestId
    this.errors = payload.errors
    this.retryAfter = retryAfter
  }

  get isValidationError(): boolean {
    return this.status === 422 && Boolean(this.errors)
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  get isForbidden(): boolean {
    return this.status === 403
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function isAbortError(error: unknown): error is Error {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError'
}

export function extractErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (error instanceof Error) {
    return error.message || fallback
  }
  if (typeof error === 'string') {
    return error || fallback
  }
  return fallback
}
