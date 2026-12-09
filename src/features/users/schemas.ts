import { z } from 'zod'
import { createEmailSchema, createUserNameSchema } from '@/lib/validation'
import { m } from '@/paraglide/messages'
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
