import { h, type VNodeChild } from 'vue'
import { Star, TrendingDown, TrendingUp } from '@lucide/vue'
import { SparklineChart } from '@/components/display'
import { Progress } from '@/components/ui/progress'
import {
  formatCurrencyCents,
  formatNumber,
  formatRelativeTime,
  formatUtcDateTime,
} from '@/lib/format'
import type { DeepKeyOf } from '@/lib/path'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { SummaryType, TableSummarizerConfig } from '../types'
import { BaseColumn } from './base-column'
import {
  buildFormattedSummarizers,
  renderCellShell,
  resolveRowOption,
  resolveSummaryTypes,
} from './cell-render'

export class DateTimeColumn<
  TData extends object = Record<string, unknown>,
  TValue = string | null,
> extends BaseColumn<TData, TValue> {
  private useRelative = false
  private targetLocale?: string
  private formatFn?: (iso: string, row: TData) => string

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.placeholderText = '—'
  }

  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    key: DeepKeyOf<TData>,
  ): DateTimeColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): DateTimeColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): DateTimeColumn<TData, TValue> {
    return new DateTimeColumn<TData, TValue>(keyOrId, accessorFn)
  }

  /** 以相对时间展示（如「3 小时前」），并在 Tooltip 显示完整 UTC 时间 */
  since(enabled = true): this {
    this.useRelative = enabled
    return this
  }

  locale(value: string): this {
    this.targetLocale = value
    return this
  }

  format(formatter: (iso: string, row: TData) => string): this {
    this.formatFn = formatter
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const iso = value == null ? '' : String(value)
    const activeLocale = this.targetLocale ?? i18n.global.locale.value
    const exactFormatted = iso ? formatUtcDateTime(iso, activeLocale) : ''

    let displayText = ''
    if (iso) {
      if (this.formatFn) {
        displayText = this.formatFn(iso, row)
      } else if (this.useRelative) {
        displayText = formatRelativeTime(iso, activeLocale) ?? exactFormatted
      } else {
        displayText = exactFormatted
      }
    }

    const coreNode = h(
      'time',
      {
        ...(iso ? { datetime: iso } : {}),
        class: 'whitespace-nowrap text-muted-foreground tabular-nums',
      },
      displayText,
    )

    return renderCellShell(
      row,
      value,
      coreNode,
      this.getShellOptions(),
      this.useRelative && exactFormatted && exactFormatted !== '—' ? exactFormatted : undefined,
    )
  }
}

export class NumberColumn<
  TData extends object = Record<string, unknown>,
  TValue = number,
> extends BaseColumn<TData, TValue> {
  private decimalPlaces?: number
  private targetLocale?: string
  private showDelta = false
  private formatFn?: (value: number, row: TData) => string
  private summaryConfig?: boolean | readonly SummaryType[]

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.cellAlign = 'end'
  }

  static make<TData extends object = Record<string, unknown>, TValue = number>(
    key: DeepKeyOf<TData>,
  ): NumberColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): NumberColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): NumberColumn<TData, TValue> {
    return new NumberColumn<TData, TValue>(keyOrId, accessorFn)
  }

  decimals(places: number): this {
    this.decimalPlaces = places
    return this
  }

  locale(value: string): this {
    this.targetLocale = value
    return this
  }

  delta(enabled = true): this {
    this.showDelta = enabled
    return this
  }

  format(formatter: (value: number, row: TData) => string): this {
    this.formatFn = formatter
    return this
  }

  summary(config: boolean | readonly SummaryType[] = true): this {
    this.summaryConfig = config
    return this
  }

  protected resolveSummarizers(): readonly TableSummarizerConfig<TData>[] | undefined {
    const types = resolveSummaryTypes(this.summaryConfig)
    return buildFormattedSummarizers('number', types, {
      accessorFn: this.customAccessorFn,
      accessorKey: this.fieldKey,
      customSummarizers: this.customSummarizers,
      formatValue: (val) => {
        const activeLocale = this.targetLocale ?? i18n.global.locale.value
        const base = formatNumber(val, activeLocale, this.decimalPlaces)
        const staticPrefix = typeof this.prefixOpt === 'string' ? this.prefixOpt : ''
        const staticSuffix = typeof this.suffixOpt === 'string' ? this.suffixOpt : ''
        return `${staticPrefix}${base}${staticSuffix}`
      },
    })
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const num = typeof value === 'number' ? value : Number(value)
    const hasValue = value !== null && value !== undefined && Number.isFinite(num)
    const activeLocale = this.targetLocale ?? i18n.global.locale.value

    let formatted = ''
    let customPrefixed = false
    if (hasValue) {
      if (this.formatFn) {
        formatted = this.formatFn(num, row)
      } else {
        const coreNum = formatNumber(num, activeLocale, this.decimalPlaces)
        const signPrefix = this.showDelta && num > 0 ? '+' : ''
        const prefixText = resolveRowOption(this.prefixOpt, value, row) ?? ''
        const suffixText = resolveRowOption(this.suffixOpt, value, row) ?? ''
        formatted = `${prefixText}${signPrefix}${coreNum}${suffixText}`
        customPrefixed = true
      }
    }

    const isPositive = Boolean(this.showDelta && hasValue && num > 0)
    const isNegative = Boolean(this.showDelta && hasValue && num < 0)
    const TrendIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : null

    const coreNode = h(
      'span',
      {
        class: cn(
          'inline-flex items-center gap-1 font-medium tabular-nums',
          isPositive && 'text-primary',
          isNegative && 'text-destructive',
        ),
      },
      [TrendIcon ? h(TrendIcon, { class: 'size-3.5 shrink-0' }) : null, formatted],
    )

    // 当已经把静态 prefix/suffix 紧凑拼接进数字本体时，避免外层再重复渲染一份前后缀
    const shellOpts = customPrefixed
      ? this.getShellOptions({ prefix: undefined, suffix: undefined })
      : this.getShellOptions()

    return renderCellShell(row, value, coreNode, shellOpts)
  }
}

export class MoneyColumn<
  TData extends object = Record<string, unknown>,
  TValue = number,
> extends BaseColumn<TData, TValue> {
  private isCents = true
  private currencyCode = 'CNY'
  private targetLocale?: string
  private summaryConfig?: boolean | readonly Exclude<SummaryType, 'count'>[]

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.cellAlign = 'end'
  }

  static make<TData extends object = Record<string, unknown>, TValue = number>(
    key: DeepKeyOf<TData>,
  ): MoneyColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): MoneyColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): MoneyColumn<TData, TValue> {
    return new MoneyColumn<TData, TValue>(keyOrId, accessorFn)
  }

  /** 输入数值是否为分（默认 true） */
  cents(enabled = true): this {
    this.isCents = enabled
    return this
  }

  currency(code: string): this {
    this.currencyCode = code
    return this
  }

  locale(value: string): this {
    this.targetLocale = value
    return this
  }

  summary(config: boolean | readonly Exclude<SummaryType, 'count'>[] = true): this {
    this.summaryConfig = config
    return this
  }

  protected resolveSummarizers(): readonly TableSummarizerConfig<TData>[] | undefined {
    const types = resolveSummaryTypes(this.summaryConfig)
    return buildFormattedSummarizers('money', types, {
      accessorFn: this.customAccessorFn,
      accessorKey: this.fieldKey,
      customSummarizers: this.customSummarizers,
      formatValue: (val) => {
        const activeLocale = this.targetLocale ?? i18n.global.locale.value
        const minorCents = this.isCents ? Math.round(val) : Math.round(val * 100)
        return formatCurrencyCents(minorCents, activeLocale, this.currencyCode)
      },
    })
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const num = typeof value === 'number' ? value : Number(value)
    const activeLocale = this.targetLocale ?? i18n.global.locale.value
    const hasValue = value !== null && value !== undefined && Number.isFinite(num)
    const centsVal = this.isCents ? num : Math.round(num * 100)
    const formatted = hasValue ? formatCurrencyCents(centsVal, activeLocale, this.currencyCode) : ''

    const coreNode = h('span', { class: 'font-medium tabular-nums' }, formatted)
    return renderCellShell(row, value, coreNode, this.getShellOptions())
  }
}

export class ProgressColumn<
  TData extends object = Record<string, unknown>,
  TValue = number,
> extends BaseColumn<TData, TValue> {
  private maxOpt: number | ((row: TData) => number) = 100
  private lowThresholdVal?: number
  private showPercentFlag = false
  private labelFormatter?: (value: number, max: number, row: TData) => string

  static make<TData extends object = Record<string, unknown>, TValue = number>(
    key: DeepKeyOf<TData>,
  ): ProgressColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): ProgressColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): ProgressColumn<TData, TValue> {
    return new ProgressColumn<TData, TValue>(keyOrId, accessorFn)
  }

  max(value: number | ((row: TData) => number)): this {
    this.maxOpt = value
    return this
  }

  lowThreshold(value: number): this {
    this.lowThresholdVal = value
    return this
  }

  showPercent(enabled = true): this {
    this.showPercentFlag = enabled
    return this
  }

  formatLabel(formatter: (value: number, max: number, row: TData) => string): this {
    this.labelFormatter = formatter
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const val = typeof value === 'number' ? value : Number(value ?? 0)
    const resolvedMax = typeof this.maxOpt === 'function' ? this.maxOpt(row) : this.maxOpt
    const safeMax = resolvedMax > 0 ? resolvedMax : 100
    const pct = Math.max(0, Math.min(100, Math.round((val / safeMax) * 100)))
    const isLow = typeof this.lowThresholdVal === 'number' && val <= this.lowThresholdVal

    const labelText = this.labelFormatter
      ? this.labelFormatter(val, safeMax, row)
      : this.showPercentFlag
        ? `${pct}%`
        : `${val} / ${safeMax}`

    const coreNode = h('div', { class: 'flex min-w-28 items-center gap-2' }, [
      h(Progress, { modelValue: pct, class: 'h-1.5 w-16 shrink-0' }),
      h(
        'span',
        {
          class: cn(
            'text-xs whitespace-nowrap tabular-nums',
            isLow ? 'font-medium text-destructive' : 'text-muted-foreground',
          ),
        },
        labelText,
      ),
    ])

    return renderCellShell(row, value, coreNode, this.getShellOptions())
  }
}

export class RatingColumn<
  TData extends object = Record<string, unknown>,
  TValue = number,
> extends BaseColumn<TData, TValue> {
  private maxStars = 5
  private showValueFlag = true
  private reviewCountResolver?: (row: TData) => number | null | undefined

  static make<TData extends object = Record<string, unknown>, TValue = number>(
    key: DeepKeyOf<TData>,
  ): RatingColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): RatingColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = number>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): RatingColumn<TData, TValue> {
    return new RatingColumn<TData, TValue>(keyOrId, accessorFn)
  }

  max(stars: number): this {
    this.maxStars = Math.max(1, stars)
    return this
  }

  showValue(enabled = true): this {
    this.showValueFlag = enabled
    return this
  }

  reviewCount(resolver: (row: TData) => number | null | undefined): this {
    this.reviewCountResolver = resolver
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const num = typeof value === 'number' ? value : Number(value)
    const hasValue = value !== null && value !== undefined && Number.isFinite(num)
    const clamped = hasValue ? Math.max(0, Math.min(this.maxStars, num)) : 0
    const filledCount = Math.round(clamped)
    const count = this.reviewCountResolver?.(row)

    const stars = Array.from({ length: this.maxStars }, (_, idx) =>
      h(Star, {
        class: cn(
          'size-3.5 shrink-0',
          idx < filledCount ? 'fill-primary text-primary' : 'text-muted-foreground/30',
        ),
        'aria-hidden': 'true',
      }),
    )

    const coreNode = hasValue
      ? h('span', { class: 'inline-flex items-center gap-1.5' }, [
          h('span', { class: 'inline-flex items-center gap-0.5' }, stars),
          this.showValueFlag
            ? h('span', { class: 'text-xs font-medium tabular-nums' }, clamped.toFixed(1))
            : null,
          typeof count === 'number'
            ? h('span', { class: 'text-xs text-muted-foreground tabular-nums' }, `(${count})`)
            : null,
        ])
      : null

    return renderCellShell(row, value, coreNode, this.getShellOptions())
  }
}

export class SparklineColumn<
  TData extends object = Record<string, unknown>,
  TValue = readonly number[],
> extends BaseColumn<TData, TValue> {
  private showLatestFlag = true
  private showDeltaFlag = true
  private formatValueFn?: (value: number, row: TData) => string
  private toneOpt: 'auto' | 'primary' | 'destructive' | 'neutral' = 'auto'

  static make<TData extends object = Record<string, unknown>, TValue = readonly number[]>(
    key: DeepKeyOf<TData>,
  ): SparklineColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = readonly number[]>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): SparklineColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = readonly number[]>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): SparklineColumn<TData, TValue> {
    return new SparklineColumn<TData, TValue>(keyOrId, accessorFn)
  }

  showLatest(enabled = true): this {
    this.showLatestFlag = enabled
    return this
  }

  showDelta(enabled = true): this {
    this.showDeltaFlag = enabled
    return this
  }

  formatValue(formatter: (value: number, row: TData) => string): this {
    this.formatValueFn = formatter
    return this
  }

  tone(value: 'auto' | 'primary' | 'destructive' | 'neutral'): this {
    this.toneOpt = value
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const values = Array.isArray(value) ? value.map((item) => Number(item)) : []
    const latest = values.at(-1)
    const formattedLatest =
      latest !== undefined && Number.isFinite(latest) && this.formatValueFn
        ? this.formatValueFn(latest, row)
        : undefined

    const coreNode = h(SparklineChart, {
      values,
      showLatest: this.showLatestFlag,
      showDelta: this.showDeltaFlag,
      formattedLatest,
      tone: this.toneOpt,
    })

    return renderCellShell(row, value, coreNode, this.getShellOptions())
  }
}
