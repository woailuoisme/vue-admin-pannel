import type { LocationQueryRaw, RouteLocationNormalizedLoaded } from 'vue-router'
import { isApiError } from '@/lib/api-error'

const REMEMBERED_EMAIL_KEY = 'vue-admin:remembered-email'

export const DEMO_ACCOUNTS = {
  admin: { email: 'admin@example.com', password: 'Admin123!' },
  viewer: { email: 'viewer@example.com', password: 'Viewer123!' },
} as const

export function readRememberedEmail(): string | null {
  if (typeof localStorage === 'undefined') return null
  const value = localStorage.getItem(REMEMBERED_EMAIL_KEY)?.trim()
  return value || null
}

export function saveRememberedEmail(email: string): void {
  if (typeof localStorage === 'undefined') return
  const normalized = email.trim()
  if (normalized) {
    localStorage.setItem(REMEMBERED_EMAIL_KEY, normalized)
  }
}

export function clearRememberedEmail(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(REMEMBERED_EMAIL_KEY)
}

export function resolveQueryEmail(route: Pick<RouteLocationNormalizedLoaded, 'query'>): string | null {
  if (typeof route.query.email !== 'string') return null
  const trimmed = route.query.email.trim()
  return trimmed || null
}

export function buildRedirectQuery(
  route: Pick<RouteLocationNormalizedLoaded, 'query'>,
  extra?: Record<string, string | undefined>,
): LocationQueryRaw | undefined {
  const query: LocationQueryRaw = {}
  if (typeof route.query.redirect === 'string' && route.query.redirect) {
    query.redirect = route.query.redirect
  }
  if (extra) {
    for (const [key, val] of Object.entries(extra)) {
      if (val) {
        query[key] = val
      }
    }
  }
  return Object.keys(query).length > 0 ? query : undefined
}

export function rethrowAuthError(error: unknown, fallbackMessage: string): never {
  if (isApiError(error) || error instanceof Error) {
    throw error
  }
  throw new Error(fallbackMessage, { cause: error })
}
