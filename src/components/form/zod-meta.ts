import type { z } from 'zod'
import { toAlternateArrayPaths } from '@/lib/form-errors'

interface ZodInternalDef {
  type?: string
  innerType?: unknown
  schema?: unknown
  in?: unknown
  out?: unknown
  shape?: Record<string, unknown>
  element?: unknown
  options?: readonly unknown[]
  left?: unknown
  right?: unknown
}

function getZodDef(node: unknown): ZodInternalDef | undefined {
  if (!node || typeof node !== 'object') return undefined
  const zodMeta = Reflect.get(node, '_zod') as { def?: ZodInternalDef } | undefined
  const directDef = (node as { def?: ZodInternalDef }).def
  return zodMeta?.def ?? directDef
}

/**
 * 启发式判断 Zod 字段是否应显示必填星号 `*`：
 * - `optional` / `nullable` / `default` 包装均视作非必填
 * - 对 `string` 尝试 `safeParse('')`，对 `boolean` 尝试 `safeParse(false)`，对 `array` 尝试 `safeParse([])`
 *   若合法则视作允许空值，不误标 `*`
 */
function isZodFieldRequired(node: unknown): boolean {
  let current = node
  let guard = 0

  while (current && guard < 8) {
    guard += 1
    const def = getZodDef(current)
    if (!def) return false
    if (def.type === 'optional' || def.type === 'nullable' || def.type === 'default') {
      return false
    }
    if (def.type === 'pipe') {
      current = def.in
      continue
    }
    if (def.type === 'string') {
      const schema = node as z.ZodType<unknown>
      return !schema.safeParse('').success
    }
    if (def.type === 'boolean') {
      const schema = node as z.ZodType<unknown>
      return !schema.safeParse(false).success
    }
    if (def.type === 'array') {
      const schema = node as z.ZodType<unknown>
      return !schema.safeParse([]).success
    }
    return true
  }

  return false
}

/**
 * 递归提取 Zod Schema 中标记为必填的字段路径集合（含嵌套对象点路径与数组 `items[].sub` 路径）
 */
export function extractRequiredFieldsFromZod(schema?: z.ZodType<unknown>, prefix = ''): ReadonlySet<string> {
  const required = new Set<string>()
  if (!schema) return required

  let current: unknown = schema
  let guard = 0
  while (current && guard < 8) {
    guard += 1
    const def = getZodDef(current)
    if (!def) break
    if (def.type === 'pipe') {
      current = def.in
      continue
    }
    if (def.type === 'optional' || def.type === 'nullable' || def.type === 'default') {
      current = def.innerType
      continue
    }
    if (def.type === 'object' && def.shape) {
      for (const [key, child] of Object.entries(def.shape)) {
        const path = prefix ? `${prefix}.${key}` : key
        if (isZodFieldRequired(child)) {
          required.add(path)
        }
        for (const nested of extractRequiredFieldsFromZod(child as z.ZodType<unknown>, path)) {
          required.add(nested)
        }
      }
    } else if (def.type === 'array' && def.element) {
      const arrayPrefix = prefix ? `${prefix}[]` : '[]'
      for (const nested of extractRequiredFieldsFromZod(def.element as z.ZodType<unknown>, arrayPrefix)) {
        required.add(nested)
      }
    } else if (def.type === 'union' && Array.isArray(def.options) && def.options.length > 0) {
      const branchSets = def.options.map((opt) => extractRequiredFieldsFromZod(opt as z.ZodType<unknown>, prefix))
      const firstSet = branchSets[0]
      if (firstSet) {
        for (const path of firstSet) {
          if (branchSets.every((s) => s.has(path))) {
            required.add(path)
          }
        }
      }
    } else if (def.type === 'intersection' && def.left && def.right) {
      for (const nested of extractRequiredFieldsFromZod(def.left as z.ZodType<unknown>, prefix)) {
        required.add(nested)
      }
      for (const nested of extractRequiredFieldsFromZod(def.right as z.ZodType<unknown>, prefix)) {
        required.add(nested)
      }
    }
    break
  }

  return required
}

/** 判断具体字段路径（含数组下标形式 `items.0.sku` / `items[0].sku`）是否匹配 Zod 提取的必填路径 */
export function matchesFieldPath(requiredPaths: ReadonlySet<string>, fieldName: string): boolean {
  if (requiredPaths.has(fieldName)) return true
  const bracketNormalized = fieldName.replace(/\.(\d+)(?=\.|$)/g, '[]').replace(/\[\d+\]/g, '[]')
  if (requiredPaths.has(bracketNormalized)) return true
  for (const alt of toAlternateArrayPaths(fieldName)) {
    if (requiredPaths.has(alt)) return true
    if (requiredPaths.has(alt.replace(/\[\d+\]/g, '[]'))) return true
  }
  return false
}
