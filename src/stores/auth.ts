import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { toast } from 'vue-sonner'
import type { AuthSessionResponse, AuthUser, SignInPayload } from '@/lib/api-types'
import { http, registerHttpAuthHandlers } from '@/lib/http'
import { i18n } from '@/locales'

let onAuthFailureRedirect: (() => void) | null = null

export function registerAuthFailureRedirect(handler: () => void): void {
  onAuthFailureRedirect = handler
}

export const useAuthStore = defineStore('auth', () => {
  const accessToken = shallowRef<string | null>(null)
  const user = shallowRef<AuthUser | null>(null)
  const bootstrapped = shallowRef(false)

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  const isAdmin = computed(() => user.value?.role === 'admin')

  function clearSession() {
    accessToken.value = null
    user.value = null
  }

  function applySession(session: AuthSessionResponse) {
    accessToken.value = session.accessToken
    user.value = session.user
  }

  async function refreshSession(): Promise<string | null> {
    try {
      const session = await http.post<AuthSessionResponse>('/auth/refresh', undefined, {
        skipAuth: true,
        skipAuthRefresh: true,
        retry: 0,
      })
      applySession(session)
      return session.accessToken
    } catch {
      clearSession()
      return null
    }
  }

  let bootstrapPromise: Promise<void> | null = null

  async function bootstrapSession(): Promise<void> {
    if (bootstrapped.value) {
      return
    }
    if (!bootstrapPromise) {
      bootstrapPromise = (async () => {
        try {
          if (!accessToken.value) {
            await refreshSession()
          }
        } finally {
          bootstrapped.value = true
          bootstrapPromise = null
        }
      })()
    }
    return bootstrapPromise
  }

  async function signIn(payload: SignInPayload): Promise<AuthUser> {
    const session = await http.post<AuthSessionResponse>('/auth/sign-in/email', payload, {
      skipAuth: true,
      skipAuthRefresh: true,
    })
    applySession(session)
    bootstrapped.value = true
    return session.user
  }

  async function fetchMe(): Promise<AuthUser> {
    const me = await http.get<AuthUser>('/users/me')
    user.value = me
    return me
  }

  async function signOut(): Promise<void> {
    try {
      await http.post('/auth/sign-out', undefined, { skipAuthRefresh: true })
    } finally {
      clearSession()
    }
  }

  registerHttpAuthHandlers({
    getAccessToken: () => accessToken.value,
    refreshToken: refreshSession,
    onAuthFailure: () => {
      clearSession()
      onAuthFailureRedirect?.()
    },
    onForbidden: (error) => {
      toast.error(error.message || i18n.global.t('auth.forbidden'))
    },
  })

  return {
    accessToken,
    user,
    bootstrapped,
    isAuthenticated,
    isAdmin,
    signIn,
    signOut,
    fetchMe,
    refreshSession,
    bootstrapSession,
    clearSession,
  }
})
