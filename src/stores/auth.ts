import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { notify } from '@/components/notification'
import type {
  AuthSessionResponse,
  AuthUser,
  ChangePasswordPayload,
  SignInPayload,
  UpdateProfilePayload,
} from '@/lib/api-types'
import { http, registerHttpAuthHandlers } from '@/lib/http'
import { i18n } from '@/locales'

let onAuthFailureRedirect: (() => void) | null = null

export function registerAuthFailureRedirect(handler: () => void): void {
  onAuthFailureRedirect = handler
}

async function submitPasswordChange(payload: ChangePasswordPayload): Promise<void> {
  await http.post<void>('/auth/change-password', payload)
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

  async function updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    const updated = await http.patch<AuthUser>('/users/me', payload)
    user.value = updated
    return updated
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
      notify.error(error.message || i18n.global.t('auth.forbidden'))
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
    updateProfile,
    changePassword: submitPasswordChange,
    refreshSession,
    bootstrapSession,
    clearSession,
  }
})
