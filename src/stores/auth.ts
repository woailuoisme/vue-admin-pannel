import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import {
  changeCurrentUserPassword,
  fetchCurrentUser,
  fetchCurrentUserPermissions,
  refreshAuthSession,
  signInWithEmail,
  signInWithEmailOtp,
  signOutSession,
  updateCurrentUserProfile,
  type AuthSessionResponse,
  type SignInPayload,
  type SignInWithEmailOtpPayload,
  type UpdateProfilePayload,
} from '@/features/auth/api'
import { resetAbilityRules, updateAbilityRules } from '@/plugins/casl'
import type { AuthUser } from '@/types/auth'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = shallowRef<string | null>(null)
  const user = shallowRef<AuthUser | null>(null)
  const bootstrapped = shallowRef(false)
  const roles = shallowRef<readonly string[]>([])
  const permissionsVersion = shallowRef<string | null>(null)
  const permissionsLoaded = shallowRef(false)
  const permissionsError = shallowRef<string | null>(null)

  let authEpoch = 0
  let activeSyncPromise: Promise<boolean> | null = null
  let activeSyncEpoch = -1
  let activeSyncSeq = 0

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))

  function hasRole(code: string): boolean {
    if (permissionsLoaded.value) {
      return roles.value.includes(code)
    }
    if (permissionsError.value !== null) {
      return false
    }
    return user.value?.role === code
  }

  const isAdmin = computed(() => hasRole('admin'))

  function clearAuthorizationState() {
    roles.value = []
    permissionsVersion.value = null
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
    if (activeSyncPromise && activeSyncEpoch === epoch) {
      return activeSyncPromise
    }

    permissionsError.value = null
    const syncSeq = ++activeSyncSeq
    const promise = (async () => {
      try {
        const res = await fetchCurrentUserPermissions()
        if (epoch !== authEpoch || !accessToken.value) {
          return false
        }
        roles.value = res.roles
        permissionsVersion.value = res.version
        permissionsLoaded.value = true
        updateAbilityRules(res.rules)
        return true
      } catch (error) {
        if (epoch === authEpoch) {
          clearAuthorizationState()
          permissionsError.value = error instanceof Error ? error.message : String(error)
        }
        return false
      } finally {
        if (activeSyncSeq === syncSeq) {
          activeSyncPromise = null
        }
      }
    })()

    activeSyncEpoch = epoch
    activeSyncPromise = promise
    return promise
  }

  async function refreshSession(): Promise<string | null> {
    const epoch = authEpoch
    try {
      const session = await refreshAuthSession()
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
    const session = await signInWithEmail(payload)
    return establishSession(session)
  }

  async function signInWithEmailOtpAction(payload: SignInWithEmailOtpPayload): Promise<AuthUser> {
    const session = await signInWithEmailOtp(payload)
    return establishSession(session)
  }

  async function fetchMe(): Promise<AuthUser> {
    const epoch = authEpoch
    const me = await fetchCurrentUser()
    if (epoch === authEpoch) {
      user.value = me
    }
    return me
  }

  async function updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    const epoch = authEpoch
    const updated = await updateCurrentUserProfile(payload)
    if (epoch === authEpoch) {
      user.value = updated
    }
    return updated
  }

  async function signOut(): Promise<void> {
    try {
      await signOutSession()
    } finally {
      clearSession()
    }
  }

  return {
    accessToken,
    user,
    bootstrapped,
    roles,
    permissionsVersion,
    permissionsLoaded,
    permissionsError,
    isAuthenticated,
    isAdmin,
    hasRole,
    syncAuthorization,
    signIn,
    signInWithEmailOtp: signInWithEmailOtpAction,
    signOut,
    fetchMe,
    updateProfile,
    changePassword: changeCurrentUserPassword,
    refreshSession,
    bootstrapSession,
    clearSession,
  }
})
