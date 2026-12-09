import { http } from '@/lib/http'
import type { AuthUser, UserRole, UserStatus } from '@/types/auth'
import type { PermissionsResponse } from '@/types/permission'

export type { AuthUser, UserRole, UserStatus }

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

export async function signInWithEmail(payload: SignInPayload): Promise<AuthSessionResponse> {
  return http.post<AuthSessionResponse>('/auth/sign-in/email', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })
}

export async function signInWithEmailOtp(payload: SignInWithEmailOtpPayload): Promise<AuthSessionResponse> {
  return http.post<AuthSessionResponse>('/auth/sign-in/email-otp', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })
}

export async function refreshAuthSession(): Promise<AuthSessionResponse> {
  return http.post<AuthSessionResponse>('/auth/refresh', undefined, {
    skipAuth: true,
    skipAuthRefresh: true,
    retry: 0,
  })
}

export async function signOutSession(): Promise<void> {
  await http.post('/auth/sign-out', undefined, { skipAuthRefresh: true })
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  return http.get<AuthUser>('/users/me')
}

export async function updateCurrentUserProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
  return http.patch<AuthUser>('/users/me', payload)
}

export async function changeCurrentUserPassword(payload: ChangePasswordPayload): Promise<void> {
  await http.post<void>('/auth/change-password', payload)
}

export async function fetchCurrentUserPermissions(): Promise<PermissionsResponse> {
  return http.get<PermissionsResponse>('/me/permissions', {
    skipPermissionsSync: true,
  })
}

export async function sendEmailOtp(payload: SendEmailOtpPayload): Promise<SendEmailOtpResponse> {
  return http.post<SendEmailOtpResponse>('/auth/email-otp/send', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
    retry: 0,
  })
}

export async function verifyEmailOtp(payload: VerifyEmailOtpPayload): Promise<VerifyEmailOtpResponse> {
  return http.post<VerifyEmailOtpResponse>('/auth/email-otp/verify', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })
}

export async function resetPasswordWithOtp(payload: ResetPasswordWithOtpPayload): Promise<void> {
  await http.post<void>('/auth/email-otp/reset-password', payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })
}
