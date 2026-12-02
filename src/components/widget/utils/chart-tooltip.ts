import { h, render, type Component } from 'vue'
import type { ChartConfig } from '@/components/ui/chart'

const MAX_TOOLTIP_CACHE_SIZE = 400
const tooltipCache = new Map<string, string>()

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
      return `${key}:${label}:${color}`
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
  hideLabel?: boolean
  version?: string | number
}

let fallbackTemplateSeq = 0

/**
 * 创建无内存泄漏的 Unovis Tooltip 渲染模板。
 * 替代 `ui/chart/utils` 中缺失卸载与缓存键不全的 `componentToString`：
 * 1) 渲染后立即调用 `render(null, host)` 卸载临时 Vue 子树，防止 DOM/响应式订阅泄漏；
 * 2) 缓存键包含 config 指纹与外层状态版本号，避免配置/筛选变更后命中陈旧缓存；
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
  const configFingerprint = buildConfigFingerprint(config)

  return (raw: unknown, x: number | Date): string => {
    const extracted = extractDatumPayload(raw)
    const payload = options.transformPayload ? options.transformPayload(raw, extracted) : extracted
    if (!payload) return ''
    const xVal = x instanceof Date ? x.getTime() : x
    const key = `${instanceId}|${options.version ?? ''}|${configFingerprint}|${String(xVal)}|${serializeObjectStable(payload)}`

    const hit = tooltipCache.get(key)
    if (hit !== undefined) return hit

    const host = document.createElement('div')
    const labelFormatter = options.labelFormatter
      ? (tickX: number | Date) => options.labelFormatter!(tickX, extracted)
      : undefined

    const vnode = h(component, {
      config,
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
