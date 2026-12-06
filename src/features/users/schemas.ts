import { z } from 'zod'
import { Grid, SelectField, TextInput, ToggleField, type FormSchemaInput } from '@/components/form'
import type { UserRole, UserStatus } from '@/lib/api-types'
import { createEmailSchema, createUserNameSchema } from '@/lib/validation'
import { m } from '@/paraglide/messages'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from './status'
import type { UserItem, UserPayload } from './api'

export const userFormSchema = z.object({
  name: createUserNameSchema(1, () => m.validation_user_name_required()),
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

export function buildUserFormSchema(): FormSchemaInput<UserFormValues>[] {
  return [
    Grid.make<UserFormValues>(2).schema([
      TextInput.make<UserFormValues>('name')
        .label(() => m.users_form_name_label())
        .placeholder(() => m.users_form_name_placeholder())
        .required(),
      TextInput.make<UserFormValues>('email')
        .email()
        .label(() => m.users_form_email_label())
        .placeholder(() => m.users_form_email_placeholder())
        .required(),
      SelectField.make<UserFormValues, UserRole>('role')
        .label(() => m.users_form_role_label())
        .options(() => USER_ROLE_CATALOG.toOptions()),
      SelectField.make<UserFormValues, UserStatus>('status')
        .label(() => m.users_form_status_label())
        .options(() => USER_STATUS_CATALOG.toOptions()),
      ToggleField.make<UserFormValues>('emailVerified')
        .label(() => m.users_form_email_verified_label())
        .description(() => m.users_form_email_verified_hint())
        .columnSpan('full'),
    ]),
  ]
}
