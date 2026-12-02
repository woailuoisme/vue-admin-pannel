import { z } from 'zod'
import { i18n } from '@/locales'
import { isValidDateRangeOrder, parseSafeDate } from './date'

/** 生成延迟求值的 Zod 多语言错误配置（支持切换语言后实时更新校验提示） */
export function zMsg(key: string, params?: Record<string, unknown>) {
  return {
    error: () => (params ? i18n.global.t(key, params) : i18n.global.t(key)),
  }
}

/** 构造可复用的用户基础姓名字段校验规则 */
export function createUserNameSchema(minLength: number, minErrorKey: string) {
  return z.string().trim().min(minLength, zMsg(minErrorKey)).max(60, zMsg('validation.maxChars60'))
}

/** 构造可复用的邮箱字段校验规则 */
export function createEmailSchema(errorKey = 'validation.emailInvalid') {
  return z.email(zMsg(errorKey))
}

/** 构造可复用的日期字符串校验规则（支持 YYYY-MM-DD 与 ISO 8601） */
export function createDateStringSchema(errorKey = 'validation.dateInvalid') {
  return z
    .string()
    .trim()
    .refine((val) => val === '' || parseSafeDate(val) !== null, zMsg(errorKey))
}

/** 构造可复用的日期区间 `{ start, end }` 校验规则，约束结束日期不早于开始日期 */
export function createDateRangeSchema(errorKey = 'validation.dateRangeOrder') {
  return z
    .object({
      start: z.string(),
      end: z.string(),
    })
    .refine((range) => isValidDateRangeOrder(range.start, range.end), {
      path: ['end'],
      ...zMsg(errorKey),
    })
}
