import { z } from 'zod'
import { m } from '@/paraglide/messages'
import { isValidDateRangeOrder, parseSafeDate } from './date'

/** 生成延迟求值的 Zod 多语言错误配置（支持切换语言后实时更新校验提示） */
export function zMsg(message: () => string) {
  return {
    error: message,
  }
}

/** 构造可复用的用户基础姓名字段校验规则 */
export function createUserNameSchema(minLength: number, minError: () => string) {
  return z
    .string()
    .trim()
    .min(minLength, zMsg(minError))
    .max(
      60,
      zMsg(() => m.validation_max_chars60()),
    )
}

/** 构造可复用的邮箱字段校验规则 */
export function createEmailSchema(error: () => string = () => m.validation_email_invalid()) {
  return z.email(zMsg(error))
}

export interface PasswordValidationMessages {
  minLength?: () => string
  confirmRequired?: () => string
  mismatch?: () => string
}

/** 构造新密码与确认密码字段组 */
export function createPasswordPairShape(messages: PasswordValidationMessages = {}) {
  return {
    newPassword: z.string().min(6, zMsg(messages.minLength ?? (() => m.profile_new_password_min_error()))),
    confirmPassword: z.string().min(1, zMsg(messages.confirmRequired ?? (() => m.profile_confirm_password_required()))),
  }
}

/** 为包含 newPassword 与 confirmPassword 的 Schema 附加一致性校验 */
export function withPasswordMatchRefine<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  mismatchMessage: () => string = () => m.profile_password_mismatch(),
) {
  return schema.refine(
    (values) => {
      const pair = values as { newPassword?: string; confirmPassword?: string }
      return pair.newPassword === pair.confirmPassword
    },
    {
      path: ['confirmPassword'],
      ...zMsg(mismatchMessage),
    },
  )
}

/** 构造带一致性校验的新密码与确认密码 Schema */
export function createConfirmedPasswordSchema(messages: PasswordValidationMessages = {}) {
  return withPasswordMatchRefine(z.object(createPasswordPairShape(messages)), messages.mismatch)
}

/** 构造可复用的日期字符串校验规则（支持 YYYY-MM-DD 与 ISO 8601） */
export function createDateStringSchema(error: () => string = () => m.validation_date_invalid()) {
  return z
    .string()
    .trim()
    .refine((val) => val === '' || parseSafeDate(val) !== null, zMsg(error))
}

/** 构造可复用的日期区间 `{ start, end }` 校验规则，约束结束日期不早于开始日期 */
export function createDateRangeSchema(error: () => string = () => m.validation_date_range_order()) {
  return z
    .object({
      start: z.string(),
      end: z.string(),
    })
    .refine((range) => isValidDateRangeOrder(range.start, range.end), {
      path: ['end'],
      ...zMsg(error),
    })
}
