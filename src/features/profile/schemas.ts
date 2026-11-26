import { z } from 'zod'
import { formGrid, textInput, type FormSchemaNode } from '@/components/form'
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

export function createProfileFormNodes(t: TranslateFn): FormSchemaNode<ProfileFormValues>[] {
  return [
    formGrid<ProfileFormValues>({
      columns: { default: 1, md: 2 },
      children: [
        textInput<ProfileFormValues>({
          name: 'name',
          label: () => t('profile.nameLabel'),
          placeholder: () => t('profile.namePlaceholder'),
          required: true,
          autocomplete: 'name',
        }),
        textInput<ProfileFormValues>({
          name: 'email',
          type: 'email',
          label: () => t('profile.emailLabel'),
          placeholder: () => t('profile.emailPlaceholder'),
          required: true,
          autocomplete: 'email',
        }),
      ],
    }),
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

export function createPasswordFormNodes(t: TranslateFn): FormSchemaNode<PasswordFormValues>[] {
  return [
    formGrid<PasswordFormValues>({
      columns: { default: 1, md: 2 },
      children: [
        textInput<PasswordFormValues>({
          name: 'currentPassword',
          type: 'password',
          label: () => t('profile.currentPasswordLabel'),
          placeholder: () => t('profile.currentPasswordPlaceholder'),
          required: true,
          revealable: true,
          autocomplete: 'current-password',
          columnSpan: 'full',
        }),
        textInput<PasswordFormValues>({
          name: 'newPassword',
          type: 'password',
          label: () => t('profile.newPasswordLabel'),
          placeholder: () => t('profile.newPasswordPlaceholder'),
          required: true,
          revealable: true,
          autocomplete: 'new-password',
        }),
        textInput<PasswordFormValues>({
          name: 'confirmPassword',
          type: 'password',
          label: () => t('profile.confirmPasswordLabel'),
          placeholder: () => t('profile.confirmPasswordPlaceholder'),
          required: true,
          revealable: true,
          autocomplete: 'new-password',
        }),
      ],
    }),
  ]
}
