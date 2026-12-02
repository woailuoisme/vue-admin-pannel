import type { ChartConfig } from '@/components/ui/chart'
import { downloadCsvText, escapeCsvCell } from '@/lib/csv'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import type {
  ChartCurveMode,
  ChartWidgetType,
  StatSparklinePoint,
  StatsOverviewColumns,
  WidgetColorTone,
} from './types'

export const WIDGET_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const

export const TONE_ACCENT_CLASS_MAP: Record<WidgetColorTone, string> = {
  primary: 'text-primary',
  success: 'text-(--chart-2)',
  warning: 'text-(--chart-4)',
  danger: 'text-destructive',
  neutral: 'text-muted-foreground',
}

export const TONE_ICON_BG_CLASS_MAP: Record<WidgetColorTone, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-(--chart-2)/12 text-(--chart-2)',
  warning: 'bg-(--chart-4)/15 text-(--chart-4)',
  danger: 'bg-destructive/10 text-destructive',
  neutral: 'bg-muted text-muted-foreground',
}

export function resolveStatsGridClass(columns: StatsOverviewColumns = 4): string {
  return resolveGridColumnsClass(columns, 'viewport')
}

export function parsePollingIntervalMs(interval: number | string | null | undefined): number | null {
  if (interval == null) return null
  if (typeof interval === 'number') {
    return Number.isFinite(interval) && interval > 0 ? interval : null
  }
  const trimmed = interval.trim().toLowerCase()
  const match = /^(\d+(?:\.\d+)?)(ms|s|m)?$/.exec(trimmed)
  if (!match) return null
  const amount = Number(match[1])
  if (!Number.isFinite(amount) || amount <= 0) return null
  const unit = match[2] ?? 'ms'
  if (unit === 'm') return Math.round(amount * 60_000)
  if (unit === 's') return Math.round(amount * 1_000)
  return Math.round(amount)
}

export function normalizeSparklinePoints(
  series: readonly number[] | readonly StatSparklinePoint[] | undefined,
): StatSparklinePoint[] {
  if (!series || series.length === 0) return []
  return series.map((item) => (typeof item === 'number' ? { value: Number.isFinite(item) ? item : 0 } : item))
}

const CSS_IDENT_RE = /^[a-zA-Z0-9_-]+$/

export function resolveChartConfigColor(config: ChartConfig, key: string | null | undefined, idx = 0): string {
  const entry = key ? config[key] : undefined
  if (key && entry && (('color' in entry && entry.color) || ('theme' in entry && entry.theme))) {
    if (CSS_IDENT_RE.test(key)) return `var(--color-${key})`
    return (
      ('color' in entry ? entry.color : undefined) ??
      ('theme' in entry ? (entry.theme?.light ?? entry.theme?.dark) : undefined) ??
      WIDGET_PALETTE[idx % WIDGET_PALETTE.length]!
    )
  }
  return WIDGET_PALETTE[idx % WIDGET_PALETTE.length]!
}

export function resolveUnovisCurveType(mode: ChartCurveMode = 'monotone'): string {
  if (mode === 'linear') return 'linear'
  if (mode === 'step') return 'stepAfter'
  return 'monotoneX'
}

export function isRadialChartType(type: ChartWidgetType): boolean {
  return type === 'donut' || type === 'pie'
}

export function exportChartDataToCsv<TDatum extends object>(
  filename: string,
  data: readonly TDatum[],
  labelKey: string,
  seriesKeys: readonly string[],
  config: ChartConfig,
): boolean {
  if (typeof document === 'undefined' || data.length === 0) return false
  const headerLabels = [
    labelKey,
    ...seriesKeys.map((k) => {
      const entry = config[k]
      return typeof entry?.label === 'string' && entry.label ? entry.label : k
    }),
  ]
  const lines: string[] = [headerLabels.map(escapeCsvCell).join(',')]
  for (const row of data) {
    const rec = row as Record<string, unknown>
    const cells = [escapeCsvCell(rec[labelKey]), ...seriesKeys.map((k) => escapeCsvCell(rec[k]))]
    lines.push(cells.join(','))
  }
  const safeName = filename.replace(/\.csv$/i, '')
  downloadCsvText(safeName, `\uFEFF${lines.join('\r\n')}`)
  return true
}

/** 序列化导出图表容器内的首个 `<svg>` 为矢量图形文件 */
export function exportChartSvg(filename: string, containerEl: HTMLElement | null): boolean {
  if (typeof document === 'undefined' || typeof XMLSerializer === 'undefined' || !containerEl) {
    return false
  }
  const svg = containerEl.querySelector('[data-slot="chart"] svg')
  if (!svg) return false

  const clone = svg.cloneNode(true) as SVGSVGElement
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }
  const xml = new XMLSerializer().serializeToString(clone)
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filename.replace(/\.svg$/i, '')}.svg`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  return true
}
