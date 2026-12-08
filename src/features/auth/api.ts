import type {
  ResetPasswordWithOtpPayload,
  SendEmailOtpPayload,
  SendEmailOtpResponse,
  VerifyEmailOtpPayload,
  VerifyEmailOtpResponse,
} from '@/lib/api-types'
import { http } from '@/lib/http'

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
