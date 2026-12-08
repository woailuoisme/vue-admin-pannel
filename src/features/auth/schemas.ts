import { z } from 'zod'
import { OtpInputField, TextInput, type FormSchemaInput } from '@/components/form'
import { createConfirmedPasswordSchema, createEmailSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'

export const loginSchema = z.object({
  email: createEmailSchema(),
  password: z.string().min(
    6,
    zMsg(() => m.validation_password_min()),
  ),
  rememberMe: z.boolean(),
})

export type LoginFormValues = z.infer<typeof loginSchema>

export function buildLoginFormSchema(): FormSchemaInput<LoginFormValues>[] {
  return [
    TextInput.make<LoginFormValues>('email')
      .email()
      .autocomplete('email')
      .label(() => m.auth_email())
      .placeholder(() => m.auth_email_placeholder())
      .required(),
    TextInput.make<LoginFormValues>('password')
      .password()
      .autocomplete('current-password')
      .label(() => m.auth_password())
      .placeholder('••••••')
      .required(),
  ]
}

export const sendOtpSchema = z.object({
  email: createEmailSchema(),
  rememberMe: z.boolean(),
})

export type SendOtpFormValues = z.infer<typeof sendOtpSchema>

export function buildSendOtpFormSchema(): FormSchemaInput<SendOtpFormValues>[] {
  return [
    TextInput.make<SendOtpFormValues>('email')
      .email()
      .autocomplete('email')
      .label(() => m.auth_email())
      .placeholder(() => m.auth_email_placeholder())
      .required(),
  ]
}

export const verifyOtpSchema = z.object({
  otp: z.string().regex(
    /^\d{6}$/,
    zMsg(() => m.auth_otp_invalid()),
  ),
})

export type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>

export function buildVerifyOtpFormSchema(): FormSchemaInput<VerifyOtpFormValues>[] {
  return [
    OtpInputField.make<VerifyOtpFormValues>('otp')
      .length(6)
      .label(() => m.auth_otp_code())
      .required(),
  ]
}

export const resetPasswordSchema = createConfirmedPasswordSchema()

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export function buildResetPasswordFormSchema(): FormSchemaInput<ResetPasswordFormValues>[] {
  return [
    TextInput.make<ResetPasswordFormValues>('newPassword')
      .password()
      .autocomplete('new-password')
      .label(() => m.profile_new_password_label())
      .placeholder(() => m.profile_new_password_placeholder())
      .required(),
    TextInput.make<ResetPasswordFormValues>('confirmPassword')
      .password()
      .autocomplete('new-password')
      .label(() => m.profile_confirm_password_label())
      .placeholder(() => m.profile_confirm_password_placeholder())
      .required(),
  ]
}
