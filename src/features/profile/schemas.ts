import { z } from 'zod'
import {
  createEmailSchema,
  createPasswordPairShape,
  createUserNameSchema,
  withPasswordMatchRefine,
  zMsg,
} from '@/lib/validation'
import { m } from '@/paraglide/messages'

export const profileValidationSchema = z.object({
  name: createUserNameSchema(2, () => m.profile_name_min_error()),
  email: createEmailSchema(() => m.profile_email_invalid_error()),
})

export const passwordValidationSchema = withPasswordMatchRefine(
  z.object({
    currentPassword: z.string().min(
      1,
      zMsg(() => m.profile_current_password_required()),
    ),
    ...createPasswordPairShape(),
  }),
)

export type ProfileFormValues = z.infer<typeof profileValidationSchema>
export type PasswordFormValues = z.infer<typeof passwordValidationSchema>
