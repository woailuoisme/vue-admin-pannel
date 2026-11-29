import type { Component } from 'vue'
import type { SparklinePoint, SparklineType } from '@/components/display'
import type { BadgeVariants } from '@/components/ui/badge'
import type { ChartConfig } from '@/components/ui/chart'
import type { Stat } from './Stat'

export type WidgetColorTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export type StatSparklineType = SparklineType
export type StatSparklinePoint = SparklinePoint

export interface StatProgressConfig {
  value: number
  max?: number
  label?: string
  showValue?: boolean
}

export interface StatBadgeConfig {
  label: string
  variant?: BadgeVariants['variant']
}

export interface StatItemConfig {
  key?: string
  label: string
  value: string | number | null | undefined
  placeholder?: string
  badge?: StatBadgeConfig
  deltaPct?: number
  deltaLabel?: string
  description?: string
  descriptionIcon?: Component
  descriptionIconPosition?: 'before' | 'after'
  descriptionTone?: WidgetColorTone
  color?: WidgetColorTone
  icon?: Component
  iconPosition?: 'header' | 'start'
  progress?: StatProgressConfig
  chart?: readonly number[] | readonly StatSparklinePoint[]
  chartType?: StatSparklineType
  tooltip?: string
  to?: string
  onClick?: () => void
}

export type StatItemInput = StatItemConfig | Stat

export interface StatsOverviewBreakpoints {
  default?: 1 | 2 | 3 | 4 | 5 | 6
  sm?: 1 | 2 | 3 | 4 | 5 | 6
  md?: 1 | 2 | 3 | 4 | 5 | 6
  lg?: 1 | 2 | 3 | 4 | 5 | 6
  xl?: 1 | 2 | 3 | 4 | 5 | 6
}

export type StatsOverviewColumns = 1 | 2 | 3 | 4 | 5 | 6 | StatsOverviewBreakpoints

export type ChartWidgetType =
  | 'line'
  | 'area'
  | 'stacked-area'
  | 'bar'
  | 'stacked-bar'
  | 'horizontal-bar'
  | 'donut'
  | 'pie'
  | 'scatter'

export type ChartCurveMode = 'monotone' | 'linear' | 'step'

export interface ChartWidgetFilterOption {
  label: string
  value: string
}

export type WidgetFilterFieldKind = 'select' | 'toggle-group' | 'switch' | 'checkbox'

export interface WidgetFilterField {
  key: string
  kind: WidgetFilterFieldKind
  label: string
  options?: readonly ChartWidgetFilterOption[]
  defaultValue?: unknown
  description?: string
}

export type WidgetFilterValues = Record<string, unknown>

export interface ChartReferenceLineConfig {
  value: number
  label?: string
  color?: string
}

export interface ChartWidgetSeriesConfig {
  key: string
  label: string
  color?: string
}

export interface ChartWidgetSelectPayload<TDatum extends object = Record<string, unknown>> {
  index: number
  datum: TDatum
  label: string
  value?: number
  seriesKey?: string
}

export interface WidgetChartConfig<TDatum extends object = Record<string, unknown>> {
  data: readonly TDatum[]
  config: ChartConfig
  labelKey: keyof TDatum & string
  valueKey: keyof TDatum & string
  seriesKeys?: readonly (keyof TDatum & string)[]
}
