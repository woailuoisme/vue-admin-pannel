import { http } from 'msw'
import type { UserRole } from '@/lib/api-types'
import type {
  MeRolesResponse,
  PermissionSubjectName,
  PermissionsResponse,
  RoleSummary,
} from '@/types/permission'
import { jsonResponse, requireAuth } from '../middleware'

const VIEWER_SUBJECTS: readonly Exclude<PermissionSubjectName, 'all'>[] = [
  'overview',
  'categories',
  'products',
  'orders',
  'users',
  'showcase',
  'profile',
  'notifications',
]

const ROLE_CATALOG: Record<UserRole, RoleSummary> = {
  admin: {
    id: 'role_admin',
    code: 'admin',
    name: '系统管理员',
    description: '拥有控制台全部资源与系统配置权限',
  },
  viewer: {
    id: 'role_viewer',
    code: 'viewer',
    name: '只读观察员',
    description: '可查看业务列表与详情数据，无变更操作权限',
  },
}

export function resolveRolePermissions(role: UserRole): PermissionsResponse {
  if (role === 'admin') {
    return {
      rules: [{ action: 'manage', subject: 'all' }],
      codes: ['*'],
    }
  }

  return {
    rules: [{ action: ['list', 'show'], subject: [...VIEWER_SUBJECTS] }],
    codes: VIEWER_SUBJECTS.flatMap((subject) => [`${subject}:list`, `${subject}:show`]),
  }
}

export function resolveUserRoles(role: UserRole): MeRolesResponse {
  return {
    roles: [ROLE_CATALOG[role]],
  }
}

export const permissionHandlers = [
  http.get('/v1/permissions', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }
    return jsonResponse(resolveRolePermissions(auth.user.role), 200, request)
  }),

  http.get('/v1/me/roles', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }
    return jsonResponse(resolveUserRoles(auth.user.role), 200, request)
  }),
]
