import { http } from 'msw'
import type { UserRole } from '@/lib/api-types'
import type { PermissionSubjectName, PermissionsResponse } from '@/types/permission'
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

export function resolveRolePermissions(role: UserRole): PermissionsResponse {
  if (role === 'admin') {
    return {
      version: '2026.12.casl-v1-admin',
      roles: ['admin'],
      rules: [{ action: ['manage'], subject: ['all'] }],
    }
  }

  return {
    version: '2026.12.casl-v1-viewer',
    roles: ['viewer'],
    rules: [{ action: ['list', 'show'], subject: [...VIEWER_SUBJECTS] }],
  }
}

export const permissionHandlers = [
  http.get('/v1/me/permissions', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }
    const payload = resolveRolePermissions(auth.user.role)
    return jsonResponse(payload, 200, request, {
      'Cache-Control': 'private, no-cache',
      Vary: 'Authorization',
      'X-Permissions-Version': payload.version,
    })
  }),
]
