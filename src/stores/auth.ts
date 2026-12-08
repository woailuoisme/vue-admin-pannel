import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { notify } from '@/components/notification'
import type {
  AuthSessionResponse,
  AuthUser,
  ChangePasswordPayload,
  SignInPayload,
  SignInWithEmailOtpPayload,
  UpdateProfilePayload,
} from '@/lib/api-types'
import { http, registerHttpAuthHandlers } from '@/lib/http'
import { resetAbilityRules, updateAbilityRules } from '@/plugins/casl'
import type { MeRolesResponse, PermissionsResponse, RoleSummary } from '@/types/permission'
import { m } from '@/paraglide/messages'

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
  const roles = shallowRef<readonly RoleSummary[]>([])
  const permissionCodes = shallowRef<readonly string[]>([])
  const permissionsLoaded = shallowRef(false)
  const permissionsError = shallowRef<string | null>(null)

  let authEpoch = 0

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  const roleCodes = computed(() => roles.value.map((item) => item.code))

  function hasRole(code: string): boolean {
    if (permissionsLoaded.value) {
      return roleCodes.value.includes(code)
    }
    if (permissionsError.value !== null) {
      return false
    }
    return user.value?.role === code
  }

  const isAdmin = computed(() => hasRole('admin'))

  function clearAuthorizationState() {
    roles.value = []
    permissionCodes.value = []
    permissionsLoaded.value = false
    permissionsError.value = null
    resetAbilityRules()
  }

  function clearSession() {
    authEpoch += 1
    accessToken.value = null
    user.value = null
    clearAuthorizationState()
  }

  function applySession(session: AuthSessionResponse) {
    authEpoch += 1
    accessToken.value = session.accessToken
    user.value = session.user
  }

  async function syncAuthorization(): Promise<boolean> {
    if (!accessToken.value) {
      clearAuthorizationState()
      return false
    }
    const epoch = authEpoch
    permissionsError.value = null
    try {
      const [permissionsRes, rolesRes] = await Promise.all([
        http.get<PermissionsResponse>('/permissions'),
        http.get<MeRolesResponse>('/me/roles'),
      ])
      if (epoch !== authEpoch || !accessToken.value) {
        return false
      }
      roles.value = rolesRes.roles
      permissionCodes.value = permissionsRes.codes
      permissionsLoaded.value = true
      updateAbilityRules(permissionsRes.rules)
      return true
    } catch (error) {
      if (epoch === authEpoch) {
        clearAuthorizationState()
        permissionsError.value = error instanceof Error ? error.message : String(error)
      }
      return false
    }
  }

  async function refreshSession(): Promise<string | null> {
    const epoch = authEpoch
    try {
      const session = await http.post<AuthSessionResponse>('/auth/refresh', undefined, {
        skipAuth: true,
        skipAuthRefresh: true,
        retry: 0,
      })
      if (epoch !== authEpoch) {
        return null
      }
      applySession(session)
      await syncAuthorization()
      return accessToken.value
    } catch {
      if (epoch === authEpoch) {
        clearSession()
      }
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

  async function establishSession(session: AuthSessionResponse): Promise<AuthUser> {
    applySession(session)
    const loginEpoch = authEpoch
    await syncAuthorization()
    if (loginEpoch === authEpoch) {
      bootstrapped.value = true
    }
    return session.user
  }

  async function signIn(payload: SignInPayload): Promise<AuthUser> {
    const session = await http.post<AuthSessionResponse>('/auth/sign-in/email', payload, {
      skipAuth: true,
      skipAuthRefresh: true,
    })
    return establishSession(session)
  }

  async function signInWithEmailOtp(payload: SignInWithEmailOtpPayload): Promise<AuthUser> {
    const session = await http.post<AuthSessionResponse>('/auth/sign-in/email-otp', payload, {
      skipAuth: true,
      skipAuthRefresh: true,
    })
    return establishSession(session)
  }

  async function fetchMe(): Promise<AuthUser> {
    const epoch = authEpoch
    const me = await http.get<AuthUser>('/users/me')
    if (epoch === authEpoch) {
      user.value = me
    }
    return me
  }

  async function updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    const epoch = authEpoch
    const updated = await http.patch<AuthUser>('/users/me', payload)
    if (epoch === authEpoch) {
      user.value = updated
    }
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
      notify.error(error.message || m.auth_forbidden())
    },
  })

  return {
    accessToken,
    user,
    bootstrapped,
    roles,
    roleCodes,
    permissionCodes,
    permissionsLoaded,
    permissionsError,
    isAuthenticated,
    isAdmin,
    hasRole,
    syncAuthorization,
    signIn,
    signInWithEmailOtp,
    signOut,
    fetchMe,
    updateProfile,
    changePassword: submitPasswordChange,
    refreshSession,
    bootstrapSession,
    clearSession,
  }
})
