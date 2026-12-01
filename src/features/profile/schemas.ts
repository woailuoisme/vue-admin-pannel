import { z } from 'zod'
import { Grid, TextInput, type FormSchemaInput } from '@/components/form'
import { createEmailSchema, createUserNameSchema, zMsg } from '@/lib/validation'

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
  name: createUserNameSchema(2, 'profile.nameMinError'),
  email: createEmailSchema('profile.emailInvalidError'),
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
    currentPassword: z.string().min(1, zMsg('profile.currentPasswordRequired')),
    newPassword: z.string().min(6, zMsg('profile.newPasswordMinError')),
    confirmPassword: z.string().min(1, zMsg('profile.confirmPasswordRequired')),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    ...zMsg('profile.passwordMismatch'),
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
