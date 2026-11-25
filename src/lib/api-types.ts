export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  items: T[]
  meta: PaginationMeta
}

export type FilterValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | null
  | undefined

export interface ListQueryParams {
  page?: number
  pageSize?: number
  search?: string
  sort?: string | readonly string[]
  filter?: Record<string, FilterValue>
  include?: string | readonly string[]
  fields?: Record<string, readonly string[]>
}

export interface ApiErrorPayload {
  code: string
  message: string
  errors?: Record<string, string[]>
}

export type UserRole = 'admin' | 'viewer'
export type UserStatus = 'active' | 'banned'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  status: UserStatus
  emailVerified: boolean
  lastLoginAt: string | null
  createdAt: string
}

export interface SignInPayload {
  email: string
  password: string
}

export interface AuthSessionResponse {
  accessToken: string
  expiresIn: number
  user: AuthUser
}
