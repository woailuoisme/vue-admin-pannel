/** 解析静态文案或懒求值多语言文案回调 */
export function resolveLabel(value: string | (() => string) | undefined): string {
  if (!value) return ''
  return typeof value === 'function' ? value() : value
}

/** 解析静态配置或依赖上下文的动态配置回调 */
export function resolveReactiveOpt<T, TContext>(opt: T | ((ctx: TContext) => T), ctx: TContext): T {
  return typeof opt === 'function' ? (opt as (c: TContext) => T)(ctx) : opt
}

/** 从允许的字符串枚举集合中安全收窄未知值 */
export function pickAllowedValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  if (typeof value !== 'string') return undefined
  return allowed.find((item) => item === value)
}

/** 生成枚举型分段选择器（如 ToggleGroup / Tabs）的安全更新处理器 */
export function createEnumSetter<T extends string>(allowed: readonly T[], apply: (next: T) => void) {
  return (value: unknown) => {
    const matched = pickAllowedValue(value, allowed)
    if (matched !== undefined) {
      apply(matched)
    }
  }
}
