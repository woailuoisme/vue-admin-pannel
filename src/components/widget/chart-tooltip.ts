import { h, render, type Component } from 'vue'
import type { ChartConfig } from '@/components/ui/chart'

export const CHART_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const

const CSS_IDENT_RE = /^[a-zA-Z0-9_-]+$/

export function resolveChartConfigColor(config: ChartConfig, key: string | null | undefined, idx = 0): string {
  const entry = key ? config[key] : undefined
  if (key && entry && (('color' in entry && entry.color) || ('theme' in entry && entry.theme))) {
    if (CSS_IDENT_RE.test(key)) return `var(--color-${key})`
    return (
      ('color' in entry ? entry.color : undefined) ??
      ('theme' in entry ? (entry.theme?.light ?? entry.theme?.dark) : undefined) ??
      CHART_PALETTE[idx % CHART_PALETTE.length]!
    )
  }
  return CHART_PALETTE[idx % CHART_PALETTE.length]!
}

const MAX_TOOLTIP_CACHE_SIZE = 400
const tooltipCache = new Map<string, string>()

let nextFnId = 0
const fnIdMap = new WeakMap<object, number>()

/** 为函数实例分配稳定递增标识，避免依赖 Function.prototype.toString 源码 */
export function getStableFnId(fn: object): number {
  let id = fnIdMap.get(fn)
  if (id === undefined) {
    id = ++nextFnId
    fnIdMap.set(fn, id)
  }
  return id
}

/** 计算紧凑确定性 FNV-1a 指纹，用于感知数据内容变化而保持缓存键短小 */
export function hashTooltipParts(parts: readonly (string | number | boolean | null | undefined)[]): string {
  let hash = 0x811c9dc5
  for (const part of parts) {
    const str = part === null || part === undefined ? '' : String(part)
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i)
      hash = Math.imul(hash, 0x01000193)
    }
    hash ^= 0x1f
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

function serializeObjectStable(record: Record<string, unknown>): string {
  const keys = Object.keys(record).toSorted()
  const sorted: Record<string, unknown> = {}
  for (const key of keys) {
    sorted[key] = record[key]
  }
  return JSON.stringify(sorted)
}

function buildConfigFingerprint(config: ChartConfig): string {
  return Object.keys(config)
    .toSorted()
    .map((key) => {
      const entry = config[key]
      const label = typeof entry?.label === 'string' ? entry.label : key
      const color = entry && 'color' in entry ? (entry.color ?? '') : ''
      const theme =
        entry && 'theme' in entry && entry.theme ? `${entry.theme.light ?? ''}/${entry.theme.dark ?? ''}` : ''
      return `${key}:${label}:${color}:${theme}`
    })
    .join('|')
}

export function extractDatumPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {}
  const obj = raw as Record<string, unknown>
  if ('datum' in obj && obj.datum && typeof obj.datum === 'object') {
    return obj.datum as Record<string, unknown>
  }
  if ('data' in obj && obj.data && typeof obj.data === 'object') {
    return obj.data as Record<string, unknown>
  }
  return obj
}

export interface ChartTooltipTemplateOptions {
  instanceId?: string
  labelFormatter?: (x: number | Date, datum?: Record<string, unknown>) => string
  transformPayload?: (raw: unknown, extracted: Record<string, unknown>) => Record<string, unknown> | null
  resolveConfig?: (raw: unknown, extracted: Record<string, unknown>, baseConfig: ChartConfig) => ChartConfig
  hideLabel?: boolean
  version?: string | number
}

let fallbackTemplateSeq = 0

/**
 * 创建无内存泄漏的 Unovis Tooltip 渲染模板。
 * 替代 `ui/chart/utils` 中缺失卸载与缓存键不全的 `componentToString`：
 * 1) 渲染后立即调用 `render(null, host)` 卸载临时 Vue 子树，防止 DOM/响应式订阅泄漏；
 * 2) 缓存键包含有效 config 指纹、实际渲染标题、外层状态版本号，避免配置/数据/语言变更后命中陈旧缓存；
 * 3) 上限裁剪防止长时间会话无限增长。
 */
export function createChartTooltipTemplate(
  config: ChartConfig,
  component: Component,
  options: ChartTooltipTemplateOptions = {},
) {
  if (typeof document === 'undefined') {
    return undefined
  }

  const instanceId = options.instanceId ?? `tpl-${++fallbackTemplateSeq}`
  const baseConfigFingerprint = buildConfigFingerprint(config)

  return (raw: unknown, x: number | Date): string => {
    const extracted = extractDatumPayload(raw)
    const payload = options.transformPayload ? options.transformPayload(raw, extracted) : extracted
    if (!payload) return ''

    const effectiveConfig = options.resolveConfig ? options.resolveConfig(raw, extracted, config) : config
    const effectiveConfigFingerprint = options.resolveConfig
      ? buildConfigFingerprint(effectiveConfig)
      : baseConfigFingerprint
    const resolvedLabel =
      !options.hideLabel && options.labelFormatter ? options.labelFormatter(x, extracted) : undefined
    const xVal = x instanceof Date ? x.getTime() : x
    const key = [
      instanceId,
      options.version ?? '',
      effectiveConfigFingerprint,
      String(xVal),
      resolvedLabel ?? '',
      serializeObjectStable(payload),
    ].join('|')

    const hit = tooltipCache.get(key)
    if (hit !== undefined) return hit

    const host = document.createElement('div')
    const labelFormatter = resolvedLabel !== undefined ? () => resolvedLabel : undefined

    const vnode = h(component, {
      config: effectiveConfig,
      payload,
      x,
      ...(options.hideLabel ? { hideLabel: true } : {}),
      ...(labelFormatter ? { labelFormatter } : {}),
    })
    render(vnode, host)
    const html = host.innerHTML
    render(null, host)

    if (tooltipCache.size >= MAX_TOOLTIP_CACHE_SIZE) {
      tooltipCache.clear()
    }
    tooltipCache.set(key, html)
    return html
  }
}

export function clearChartTooltipCache() {
  tooltipCache.clear()
}
