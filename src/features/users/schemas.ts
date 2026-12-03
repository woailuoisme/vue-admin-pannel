import { z } from 'zod'
import { Grid, SelectField, TextInput, ToggleField, type FormSchemaInput } from '@/components/form'
import type { UserRole, UserStatus } from '@/lib/api-types'
import { createEmailSchema, createUserNameSchema } from '@/lib/validation'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from './status'
import type { UserItem, UserPayload } from './api'

export const userFormSchema = z.object({
  name: createUserNameSchema(1, 'validation.userNameRequired'),
  email: createEmailSchema(),
  role: z.enum(['admin', 'viewer']),
  status: z.enum(['active', 'banned']),
  emailVerified: z.boolean(),
})

export type UserFormValues = z.infer<typeof userFormSchema>

export function toUserFormValues(editing: UserItem | null): UserFormValues {
  return {
    name: editing?.name ?? '',
    email: editing?.email ?? '',
    role: editing?.role ?? 'viewer',
    status: editing?.status ?? 'active',
    emailVerified: editing?.emailVerified ?? true,
  }
}

export function toUserPayload(values: UserFormValues): UserPayload {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role,
    status: values.status,
    emailVerified: values.emailVerified,
  }
}

export function buildUserFormSchema(t: (key: string) => string): FormSchemaInput<UserFormValues>[] {
  return [
    Grid.make<UserFormValues>(2).schema([
      TextInput.make<UserFormValues>('name')
        .label(() => t('users.form.nameLabel'))
        .placeholder(() => t('users.form.namePlaceholder'))
        .required(),
      TextInput.make<UserFormValues>('email')
        .email()
        .label(() => t('users.form.emailLabel'))
        .placeholder(() => t('users.form.emailPlaceholder'))
        .required(),
      SelectField.make<UserFormValues, UserRole>('role')
        .label(() => t('users.form.roleLabel'))
        .options(() => USER_ROLE_CATALOG.toOptions()),
      SelectField.make<UserFormValues, UserStatus>('status')
        .label(() => t('users.form.statusLabel'))
        .options(() => USER_STATUS_CATALOG.toOptions()),
      ToggleField.make<UserFormValues>('emailVerified')
        .label(() => t('users.form.emailVerifiedLabel'))
        .description(() => t('users.form.emailVerifiedHint'))
        .columnSpan('full'),
    ]),
  ]
}
