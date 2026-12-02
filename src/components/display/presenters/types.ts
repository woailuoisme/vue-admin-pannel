import type { Component, VNodeChild } from 'vue'
import type { BadgeVariants } from '@/components/ui/badge'
import type { SparklineTone } from '../SparklineChart.vue'
import type {
  ImageDisplayAspect,
  ImageDisplayLayout,
  ImageDisplayShape,
  ImageDisplaySize,
  StatusDotTone,
} from '../status-tone'

export interface PresentedNodeResult {
  node: VNodeChild
  isEmpty: boolean
  copyValue?: string
  autoTooltip?: string
  statusDot?: StatusDotTone
  suppressAffix?: boolean
}

export interface StatusBadgeEntry {
  label: string | (() => string)
  variant?: BadgeVariants['variant']
  dot?: StatusDotTone
  icon?: Component
}

export interface TextBadgeDisplayOptions {
  variant?: BadgeVariants['variant']
  label?: string
}

export interface TextPresentOptions {
  formattedText?: string
  charLimit?: number
  tagLimit?: number
  badge?: boolean | TextBadgeDisplayOptions
  icon?: Component
  iconPosition?: 'before' | 'after'
  mono?: boolean
  numeric?: boolean
  extraClass?: string
  isNegativeTrend?: boolean
}

export interface StatusPresentOptions {
  entry?: StatusBadgeEntry
  fallbackLabel?: string
}

export interface BooleanPresentOptions {
  variant?: 'badge' | 'icon' | 'text'
  trueLabel?: string
  falseLabel?: string
  trueIcon?: Component
  falseIcon?: Component
  trueBadge?: BadgeVariants['variant']
  falseBadge?: BadgeVariants['variant']
  hasExplicitTooltip?: boolean
}

export interface LinkPresentOptions {
  kind?: 'url' | 'email' | 'phone'
  href?: string
  label?: string
  external?: boolean
  stripProtocol?: boolean
}

export interface IconPresentOptions {
  boolean?: boolean
  icon?: Component
  colorClass?: string
  valueLabel?: string
  placeholder?: string
  colorScheme?: 'table' | 'entry'
}

export interface ImagePresentOptions {
  alt?: string
  fallback?: string
  shape?: ImageDisplayShape
  aspect?: ImageDisplayAspect
  thumbSize?: ImageDisplaySize
  layout?: ImageDisplayLayout
  preview?: boolean
  circular?: boolean
  stacked?: boolean
  ring?: boolean
  limit?: number
  title?: string
}

export interface ColorPresentOptions {
  showLabel?: boolean
}

export interface DateTimePresentOptions {
  since?: boolean
  locale?: string
  pattern?: string
  customText?: string
  variant?: 'table' | 'entry'
}

export interface NumberPresentOptions {
  decimals?: number
  locale?: string
  delta?: boolean
  customText?: string
  prefix?: string
  suffix?: string
}

export interface MoneyPresentOptions {
  cents?: boolean
  currency?: string
  locale?: string
}

export interface ProgressPresentOptions {
  max?: number
  lowThreshold?: number
  showPercent?: boolean
  customLabel?: string
  compact?: boolean
}

export interface RatingPresentOptions {
  max?: number
  showValue?: boolean
  reviewCount?: number | null
}

export interface SparklinePresentOptions {
  showLatest?: boolean
  showDelta?: boolean
  formattedLatest?: string
  tone?: SparklineTone
}
