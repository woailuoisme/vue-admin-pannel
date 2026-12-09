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
