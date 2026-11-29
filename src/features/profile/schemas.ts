import { z } from 'zod'
import { Grid, TextInput, type FormSchemaInput } from '@/components/form'
import { i18n } from '@/locales'

export type ProfileFormValues = {
  name: string
  email: string
}

export type PasswordFormValues = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

type TranslateFn = (key: string) => string

export const profileValidationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: () => i18n.global.t('profile.nameMinError') })
    .max(60, { error: () => i18n.global.t('validation.maxChars60') }),
  email: z.email({ error: () => i18n.global.t('profile.emailInvalidError') }),
})

export function createProfileFormNodes(t: TranslateFn): FormSchemaInput<ProfileFormValues>[] {
  return [
    Grid.make<ProfileFormValues>({ default: 1, md: 2 }).schema([
      TextInput.make<ProfileFormValues>('name')
        .label(() => t('profile.nameLabel'))
        .placeholder(() => t('profile.namePlaceholder'))
        .required()
        .autocomplete('name'),
      TextInput.make<ProfileFormValues>('email')
        .email()
        .label(() => t('profile.emailLabel'))
        .placeholder(() => t('profile.emailPlaceholder'))
        .required()
        .autocomplete('email'),
    ]),
  ]
}

export const passwordValidationSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, { error: () => i18n.global.t('profile.currentPasswordRequired') }),
    newPassword: z.string().min(6, { error: () => i18n.global.t('profile.newPasswordMinError') }),
    confirmPassword: z
      .string()
      .min(1, { error: () => i18n.global.t('profile.confirmPasswordRequired') }),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    error: () => i18n.global.t('profile.passwordMismatch'),
  })

export function createPasswordFormNodes(t: TranslateFn): FormSchemaInput<PasswordFormValues>[] {
  return [
    Grid.make<PasswordFormValues>({ default: 1, md: 2 }).schema([
      TextInput.make<PasswordFormValues>('currentPassword')
        .password()
        .label(() => t('profile.currentPasswordLabel'))
        .placeholder(() => t('profile.currentPasswordPlaceholder'))
        .required()
        .autocomplete('current-password')
        .columnSpan('full'),
      TextInput.make<PasswordFormValues>('newPassword')
        .password()
        .label(() => t('profile.newPasswordLabel'))
        .placeholder(() => t('profile.newPasswordPlaceholder'))
        .required()
        .autocomplete('new-password'),
      TextInput.make<PasswordFormValues>('confirmPassword')
        .password()
        .label(() => t('profile.confirmPasswordLabel'))
        .placeholder(() => t('profile.confirmPasswordPlaceholder'))
        .required()
        .autocomplete('new-password'),
    ]),
  ]
}
