import { z } from 'zod'
import { createConfirmedPasswordSchema, createEmailSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'

export const loginSchema = z.object({
  email: createEmailSchema(),
  password: z.string().min(
    6,
    zMsg(() => m.validation_min_chars({ min: 6 })),
  ),
  rememberMe: z.boolean(),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export const sendOtpSchema = z.object({
  email: createEmailSchema(),
  rememberMe: z.boolean(),
})

export type SendOtpFormValues = z.infer<typeof sendOtpSchema>

export const verifyOtpSchema = z.object({
  otp: z.string().regex(
    /^\d{6}$/,
    zMsg(() => m.auth_otp_invalid()),
  ),
})

export type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>

export const resetPasswordSchema = createConfirmedPasswordSchema()

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>
