import type { ActionConfig } from './types'

export function resolveActionValue<T, TContext>(
  value: T | ((ctx: TContext) => T) | undefined,
  ctx: TContext,
): T | undefined {
  if (value === undefined) return undefined
  return typeof value === 'function' ? (value as (c: TContext) => T)(ctx) : value
}

export function defineAction<TContext = void>(
  config: ActionConfig<TContext>,
): ActionConfig<TContext> {
  return config
}
