import { getCurrentInstance, inject } from 'vue'
import { storeToRefs } from 'pinia'
import { ABILITY_TOKEN } from '@casl/vue'
import { appAbility, checkAbilityCan, checkPermissionAll, checkPermissionAny } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'
import type {
  AppAbility,
  PermissionAction,
  PermissionSubjectName,
  RoutePermissionRule,
} from '@/types/permission'

/**
 * 统一业务权限与角色判断 Composable（基于 CASL v7 Ability 与 Auth 会话）。
 */
export function usePermissions() {
  const ability =
    (getCurrentInstance() ? inject<AppAbility | null>(ABILITY_TOKEN, null) : null) ?? appAbility
  const authStore = useAuthStore()

  function can(
    action: PermissionAction,
    subjectName: PermissionSubjectName,
    record?: unknown,
  ): boolean {
    return checkAbilityCan(ability, action, subjectName, record)
  }

  function cannot(
    action: PermissionAction,
    subjectName: PermissionSubjectName,
    record?: unknown,
  ): boolean {
    return !can(action, subjectName, record)
  }

  function canField(
    action: PermissionAction,
    subjectName: PermissionSubjectName,
    field: string,
    record?: unknown,
  ): boolean {
    return checkAbilityCan(ability, action, subjectName, record, field)
  }

  function canAny(rules: readonly RoutePermissionRule[]): boolean {
    return checkPermissionAny(ability, rules)
  }

  function canAll(rules: readonly RoutePermissionRule[]): boolean {
    return checkPermissionAll(ability, rules)
  }

  function hasRole(roleCode: string): boolean {
    return authStore.hasRole(roleCode)
  }

  function hasAnyRole(roleCodes: readonly string[]): boolean {
    return roleCodes.some((code) => authStore.hasRole(code))
  }

  const { roles, roleCodes, permissionCodes, permissionsLoaded } = storeToRefs(authStore)

  return {
    can,
    cannot,
    canField,
    canAny,
    canAll,
    hasRole,
    hasAnyRole,
    roles,
    roleCodes,
    permissionCodes,
    permissionsLoaded,
    refreshPermissions: () => authStore.syncAuthorization(),
  }
}
