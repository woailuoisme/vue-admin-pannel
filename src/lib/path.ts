type PathLeaf =
  | string
  | number
  | boolean
  | bigint
  | symbol
  | null
  | undefined
  | Date
  | readonly unknown[]

/**
 * 提取最多 3 层嵌套对象属性点路径（如 `customer.email`），用于表格与详情列的类型安全补全。
 */
export type DeepKeyOf<T, Depth extends number[] = []> = Depth['length'] extends 3
  ? never
  : T extends PathLeaf
    ? never
    : string extends keyof T
      ? string
      : {
          [K in keyof T & string]: NonNullable<T[K]> extends PathLeaf
            ? K
            : K | `${K}.${DeepKeyOf<NonNullable<T[K]>, [...Depth, 1]>}`
        }[keyof T & string]

/**
 * 根据点路径从对象类型推断对应值类型；中间层级可空时保留 `null` / `undefined`。
 */
export type DeepValue<T, TPath extends string> = TPath extends `${infer Head}.${infer Rest}`
  ? Head extends keyof NonNullable<T>
    ? null extends T
      ? DeepValue<NonNullable<T>[Head], Rest> | null
      : undefined extends T
        ? DeepValue<NonNullable<T>[Head], Rest> | undefined
        : DeepValue<NonNullable<T>[Head], Rest>
    : unknown
  : TPath extends keyof NonNullable<T>
    ? null extends T
      ? NonNullable<T>[TPath] | null
      : undefined extends T
        ? NonNullable<T>[TPath] | undefined
        : NonNullable<T>[TPath]
    : unknown

/** 按点路径从未知对象中安全读取深层属性值 */
export function resolvePathValue(record: unknown, path: string): unknown {
  if (!record || typeof record !== 'object' || !path) return undefined
  if (!path.includes('.')) {
    return (record as Record<string, unknown>)[path]
  }
  const segments = path.split('.')
  let current: unknown = record
  for (const segment of segments) {
    if (current == null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}
