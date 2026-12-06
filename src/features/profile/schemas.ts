import { z } from 'zod'
import { Grid, TextInput, type FormSchemaInput } from '@/components/form'
import { createEmailSchema, createUserNameSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'

export type ProfileFormValues = {
  name: string
  email: string
}

export type PasswordFormValues = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export const profileValidationSchema = z.object({
  name: createUserNameSchema(2, () => m.profile_name_min_error()),
  email: createEmailSchema(() => m.profile_email_invalid_error()),
})

export function createProfileFormNodes(): FormSchemaInput<ProfileFormValues>[] {
  return [
    Grid.make<ProfileFormValues>({ default: 1, md: 2 }).schema([
      TextInput.make<ProfileFormValues>('name')
        .label(() => m.profile_name_label())
        .placeholder(() => m.profile_name_placeholder())
        .required()
        .autocomplete('name'),
      TextInput.make<ProfileFormValues>('email')
        .email()
        .label(() => m.profile_email_label())
        .placeholder(() => m.profile_email_placeholder())
        .required()
        .autocomplete('email'),
    ]),
  ]
}

export const passwordValidationSchema = z
  .object({
    currentPassword: z.string().min(
      1,
      zMsg(() => m.profile_current_password_required()),
    ),
    newPassword: z.string().min(
      6,
      zMsg(() => m.profile_new_password_min_error()),
    ),
    confirmPassword: z.string().min(
      1,
      zMsg(() => m.profile_confirm_password_required()),
    ),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    ...zMsg(() => m.profile_password_mismatch()),
  })

export function createPasswordFormNodes(): FormSchemaInput<PasswordFormValues>[] {
  return [
    Grid.make<PasswordFormValues>({ default: 1, md: 2 }).schema([
      TextInput.make<PasswordFormValues>('currentPassword')
        .password()
        .label(() => m.profile_current_password_label())
        .placeholder(() => m.profile_current_password_placeholder())
        .required()
        .autocomplete('current-password')
        .columnSpan('full'),
      TextInput.make<PasswordFormValues>('newPassword')
        .password()
        .label(() => m.profile_new_password_label())
        .placeholder(() => m.profile_new_password_placeholder())
        .required()
        .autocomplete('new-password'),
      TextInput.make<PasswordFormValues>('confirmPassword')
        .password()
        .label(() => m.profile_confirm_password_label())
        .placeholder(() => m.profile_confirm_password_placeholder())
        .required()
        .autocomplete('new-password'),
    ]),
  ]
}
