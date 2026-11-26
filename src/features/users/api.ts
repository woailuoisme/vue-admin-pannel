import { z } from 'zod'
import type {
  AuthUser,
  ListQueryParams,
  PaginatedResponse,
  UserRole,
  UserStatus,
} from '@/lib/api-types'
import { http } from '@/lib/http'
import { i18n } from '@/locales'

export type UserItem = AuthUser

export const userFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.userNameRequired') })
    .max(60),
  email: z.email({ error: () => i18n.global.t('validation.emailInvalid') }),
  role: z.enum(['admin', 'viewer']),
  status: z.enum(['active', 'banned']),
  emailVerified: z.boolean(),
})

export interface UserPayload {
  name: string
  email: string
  role: UserRole
  status: UserStatus
  emailVerified: boolean
}

export const usersApi = {
  list(params: ListQueryParams, signal?: AbortSignal) {
    return http.get<PaginatedResponse<UserItem>>('/users', { query: params, signal })
  },
  create(payload: UserPayload) {
    return http.post<UserItem>('/users', payload)
  },
  patch(vars: { id: string; data: Partial<UserPayload> }) {
    return http.patch<UserItem>(`/users/${vars.id}`, vars.data)
  },
  remove(id: string) {
    return http.delete(`/users/${id}`)
  },
}
