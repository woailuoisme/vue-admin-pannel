import { mapValues } from 'es-toolkit/object'

/** 将任意对象值归一化为 `Record<string, string>`，非对象/数组返回 undefined */
export function toKeyValueRecord(val: unknown): Record<string, string> | undefined {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return undefined
  return mapValues(val as Record<string, unknown>, (value) => (value == null ? '' : String(value))) as Record<
    string,
    string
  >
}
