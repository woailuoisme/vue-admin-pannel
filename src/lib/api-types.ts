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

export interface FilterAndGroup {
  and: readonly string[]
}

export type FilterValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | FilterAndGroup
  | null
  | undefined

export function isFilterAndGroup(value: unknown): value is FilterAndGroup {
  return typeof value === 'object' && value !== null && 'and' in value && Array.isArray((value as FilterAndGroup).and)
}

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
  rememberMe?: boolean
}

export type EmailOtpPurpose = 'sign-in' | 'reset-password'

export interface SendEmailOtpPayload {
  email: string
  purpose: EmailOtpPurpose
}

export interface SendEmailOtpResponse {
  expiresIn: number
  cooldownSeconds: number
  debugOtp?: string
}

export interface VerifyEmailOtpPayload {
  email: string
  otp: string
  purpose: EmailOtpPurpose
}

export interface VerifyEmailOtpResponse {
  verified: boolean
  resetToken?: string
}

export interface SignInWithEmailOtpPayload {
  email: string
  otp: string
  rememberMe?: boolean
}

export interface ResetPasswordWithOtpPayload {
  email: string
  resetToken: string
  newPassword: string
}

export interface AuthSessionResponse {
  accessToken: string
  expiresIn: number
  user: AuthUser
}

export interface UpdateProfilePayload {
  name: string
  email: string
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}
