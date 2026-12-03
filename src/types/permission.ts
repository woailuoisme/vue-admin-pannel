import type { ForcedSubject, MongoAbility, RawRuleOf } from '@casl/ability'

export type ResourceAction = 'list' | 'show' | 'create' | 'edit' | 'delete' | 'bulk'

export type PermissionAction = 'manage' | ResourceAction

export type PermissionSubjectName =
  | 'all'
  | 'overview'
  | 'categories'
  | 'products'
  | 'orders'
  | 'users'
  | 'profile'
  | 'notifications'
  | 'showcase'
  | (string & {})

export type PermissionSubject =
  | PermissionSubjectName
  | ForcedSubject<Exclude<PermissionSubjectName, 'all'>>

export type AppAbilities = [PermissionAction, PermissionSubject]
export type AppAbility = MongoAbility<AppAbilities>
export type PermissionRule = RawRuleOf<AppAbility>

export interface RoleSummary {
  id: string
  code: string
  name: string
  description?: string
}

export interface PermissionsResponse {
  rules: PermissionRule[]
  codes: string[]
}

export interface MeRolesResponse {
  roles: RoleSummary[]
}

export interface RoutePermissionRule {
  action: PermissionAction
  subject: PermissionSubjectName
  field?: string
}

export type RoutePermissionMeta =
  | RoutePermissionRule
  | { any: readonly RoutePermissionRule[] }
  | { all: readonly RoutePermissionRule[] }

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    permission?: RoutePermissionMeta
    roles?: readonly string[]
  }
}
