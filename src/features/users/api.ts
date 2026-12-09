import type { AuthUser, UserRole, UserStatus } from '@/types/auth'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { createResourceKeys, createSelectQueryOptions, type SelectQueryInput } from '@/lib/query'

export type UserItem = AuthUser

export interface UserPayload {
  name: string
  email: string
  role: UserRole
  status: UserStatus
  emailVerified: boolean
}

export const usersKeys = createResourceKeys('users')

export function fetchUsers(params: ListQueryParams, signal?: AbortSignal) {
  return http.get<PaginatedResponse<UserItem>>('/users', {
    query: params,
    signal,
  })
}

export function createUser(payload: UserPayload) {
  return http.post<UserItem>('/users', payload)
}

export function updateUser(id: string, patch: Partial<UserPayload>) {
  return http.patch<UserItem>(`/users/${encodeURIComponent(id)}`, patch)
}

export function deleteUser(id: string) {
  return http.delete(`/users/${encodeURIComponent(id)}`)
}

export const usersQueries = {
  select: (options?: SelectQueryInput) => createSelectQueryOptions(usersKeys, fetchUsers, options),
}
