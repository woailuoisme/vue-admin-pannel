import { compact } from 'es-toolkit/array'
import type { ChartConfig } from '@/components/ui/chart'
import { downloadCsvText, escapeCsvCell } from '@/lib/csv'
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

const GRID_DEFAULT_MAP: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
}

const GRID_SM_MAP: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
  5: 'sm:grid-cols-5',
  6: 'sm:grid-cols-6',
}

const GRID_MD_MAP: Record<number, string> = {
  1: 'md:grid-cols-1',
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'md:grid-cols-4',
  5: 'md:grid-cols-5',
  6: 'md:grid-cols-6',
}

const GRID_LG_MAP: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
}

const GRID_XL_MAP: Record<number, string> = {
  1: 'xl:grid-cols-1',
  2: 'xl:grid-cols-2',
  3: 'xl:grid-cols-3',
  4: 'xl:grid-cols-4',
  5: 'xl:grid-cols-5',
  6: 'xl:grid-cols-6',
}

export function resolveStatsGridClass(columns: StatsOverviewColumns = 4): string {
  if (typeof columns === 'number') {
    if (columns === 1) return 'grid-cols-1'
    if (columns === 2) return 'grid-cols-1 sm:grid-cols-2'
    if (columns === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    if (columns === 5) return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5'
    if (columns === 6) return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6'
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
  }
  const parts = [
    GRID_DEFAULT_MAP[columns.default ?? 1] ?? 'grid-cols-1',
    columns.sm ? GRID_SM_MAP[columns.sm] : '',
    columns.md ? GRID_MD_MAP[columns.md] : '',
    columns.lg ? GRID_LG_MAP[columns.lg] : '',
    columns.xl ? GRID_XL_MAP[columns.xl] : '',
  ]
  return compact(parts).join(' ')
}

export function parsePollingIntervalMs(
  interval: number | string | null | undefined,
): number | null {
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
  return series.map((item) =>
    typeof item === 'number' ? { value: Number.isFinite(item) ? item : 0 } : item,
  )
}

export function resolveChartConfigColor(config: ChartConfig, key: string, idx: number): string {
  const entry = config[key]
  if (entry && 'color' in entry && entry.color) return entry.color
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

export function buildStackedSeriesMatrix<TDatum extends Record<string, unknown>>(
  data: readonly TDatum[],
  keys: readonly string[],
): number[][] {
  return data.map((row) => keys.map((k) => Number(row[k] ?? 0)))
}

export function exportChartDataToCsv<TDatum extends Record<string, unknown>>(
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
      const label = config[k]?.label
      return typeof label === 'string' && label ? label : k
    }),
  ]
  const lines = [
    headerLabels.map(escapeCsvCell).join(','),
    ...data.map((row) =>
      [row[labelKey], ...seriesKeys.map((k) => row[k] ?? '')].map(escapeCsvCell).join(','),
    ),
  ]
  downloadCsvText(filename || 'chart-export', `\uFEFF${lines.join('\r\n')}`)
  return true
}
