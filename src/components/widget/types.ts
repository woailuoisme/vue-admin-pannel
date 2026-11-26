import type { Component } from 'vue'
import type { BadgeVariants } from '@/components/ui/badge'
import type { ChartConfig } from '@/components/ui/chart'

export type WidgetColorTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export type StatSparklineType = 'area' | 'bar'

export interface StatSparklinePoint {
  value: number
  label?: string
}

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
  /** Fallback display when value is null/undefined/empty (Filament 5 placeholder) */
  placeholder?: string
  badge?: StatBadgeConfig
  deltaPct?: number
  /** Optional suffix text beside delta badge (e.g. "vs prior window") */
  deltaLabel?: string
  description?: string
  descriptionIcon?: Component
  descriptionIconPosition?: 'before' | 'after'
  descriptionTone?: WidgetColorTone
  color?: WidgetColorTone
  icon?: Component
  /** Header renders icon top-right; start puts icon in a tinted badge beside value */
  iconPosition?: 'header' | 'start'
  /** Optional progress bar toward a target */
  progress?: StatProgressConfig
  /** Mini sparkline series (plain numbers or labeled points) */
  chart?: readonly number[] | readonly StatSparklinePoint[]
  chartType?: StatSparklineType
  tooltip?: string
  to?: string
  onClick?: () => void
}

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
  color: string
}

export type WidgetChartConfig = ChartConfig
