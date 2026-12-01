import { resolveLabel } from '@/lib/layout-grid'
import type { BaseEntryConfig } from './types'

type EntryShellConfig = Pick<
  BaseEntryConfig<Record<string, unknown>, never>,
  'label' | 'hint' | 'description' | 'tooltip' | 'align' | 'action'
>

/**
 * 统一解析条目外壳所需的标签、提示、描述与悬浮说明，
 * 避免 Code/KeyValue/Repeatable/Presented/Custom 视图各自重复编写相同计算。
 */
export function resolveEntryShellProps(
  config: EntryShellConfig,
  record: object,
  value: unknown,
  hideLabel = false,
  tooltipOverride?: string,
) {
  const rec = record as Record<string, unknown>
  const tooltipResolver = config.tooltip as
    | string
    | ((val: unknown, record: Record<string, unknown>) => string | undefined)
    | undefined
  return {
    label: resolveLabel(config.label),
    hint: resolveLabel(config.hint),
    description:
      typeof config.description === 'function' ? config.description(rec) : config.description,
    tooltip:
      tooltipOverride ??
      (typeof tooltipResolver === 'function' ? tooltipResolver(value, rec) : tooltipResolver),
    align: config.align,
    hideLabel,
    action: config.action,
    record: rec,
  }
}
