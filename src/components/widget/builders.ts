import type { Component } from 'vue'
import type { BadgeVariants } from '@/components/ui/badge'
import type {
  StatBadgeConfig,
  StatItemConfig,
  StatProgressConfig,
  StatSparklinePoint,
  StatSparklineType,
  WidgetColorTone,
} from './types'

/**
 * Filament 风格指标卡片单模式 Fluent 构建器。
 */
export class Stat {
  private readonly config: StatItemConfig

  private constructor(label: string, value: string | number | null | undefined) {
    this.config = { label, value }
  }

  static make(label: string, value: string | number | null | undefined): Stat {
    return new Stat(label, value)
  }

  key(value: string): this {
    this.config.key = value
    return this
  }

  placeholder(text: string): this {
    this.config.placeholder = text
    return this
  }

  maximumFractionDigits(digits: number): this {
    this.config.maximumFractionDigits = digits
    return this
  }

  badge(label: string, variant?: BadgeVariants['variant']): this
  badge(config: StatBadgeConfig): this
  badge(labelOrCfg: string | StatBadgeConfig, variant?: BadgeVariants['variant']): this {
    this.config.badge = typeof labelOrCfg === 'string' ? { label: labelOrCfg, variant } : labelOrCfg
    return this
  }

  delta(pct: number, label?: string): this {
    this.config.deltaPct = pct
    if (label !== undefined) this.config.deltaLabel = label
    return this
  }

  deltaLabel(text: string): this {
    this.config.deltaLabel = text
    return this
  }

  description(text: string): this {
    this.config.description = text
    return this
  }

  descriptionIcon(icon: Component, position: 'before' | 'after' = 'before'): this {
    this.config.descriptionIcon = icon
    this.config.descriptionIconPosition = position
    return this
  }

  descriptionTone(tone: WidgetColorTone): this {
    this.config.descriptionTone = tone
    return this
  }

  color(tone: WidgetColorTone): this {
    this.config.color = tone
    return this
  }

  icon(comp: Component, position?: 'header' | 'start'): this {
    this.config.icon = comp
    if (position) this.config.iconPosition = position
    return this
  }

  iconPosition(position: 'header' | 'start'): this {
    this.config.iconPosition = position
    return this
  }

  progress(valueOrCfg: number | StatProgressConfig, max = 100, label?: string): this {
    this.config.progress = typeof valueOrCfg === 'number' ? { value: valueOrCfg, max, label } : valueOrCfg
    return this
  }

  chart(series: readonly number[] | readonly StatSparklinePoint[], type?: StatSparklineType): this {
    this.config.chart = series
    if (type) this.config.chartType = type
    return this
  }

  chartType(type: StatSparklineType): this {
    this.config.chartType = type
    return this
  }

  tooltip(text: string): this {
    this.config.tooltip = text
    return this
  }

  to(target: string): this {
    this.config.to = target
    return this
  }

  onClick(handler: () => void): this {
    this.config.onClick = handler
    return this
  }

  toConfig(): StatItemConfig {
    return this.config
  }
}
