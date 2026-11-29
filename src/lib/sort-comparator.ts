import { resolvePathValue } from './path'

/** 排序键：字段名 + 是否降序 */
export interface SortKeySpec {
  key: string
  desc?: boolean
}

/** 数字按大小、布尔按真假、其余按 localeCompare 比较两个字段值 */
function compareFieldValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return String(a ?? '').localeCompare(String(b ?? ''))
}

/** 按多个排序键依次比较两条记录；全部相等返回 0，由调用方决定兜底顺序 */
export function compareBySortKeys<T extends Record<string, unknown>>(
  a: T,
  b: T,
  specs: readonly SortKeySpec[],
): number {
  for (const spec of specs) {
    const cmp = compareFieldValues(resolvePathValue(a, spec.key), resolvePathValue(b, spec.key))
    if (cmp !== 0) return spec.desc ? -cmp : cmp
  }
  return 0
}
