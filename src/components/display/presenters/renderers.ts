import { h, type VNodeChild } from 'vue'
import { CheckCircle2, ExternalLink, Mail, Phone, Star, TrendingDown, TrendingUp, XCircle } from '@lucide/vue'
import { clamp } from 'es-toolkit/math'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { formatRelativeTime, formatUtcDateTime, parseSafeDate } from '@/lib/date'
import { formatCurrencyCents, formatNumber } from '@/lib/format'
import { resolveLabel } from '@/lib/reactive'
import { sanitizeLinkUrl } from '@/lib/url'
import { i18n } from '@/locales'
import { cn } from 'cn'
import ColorSwatch from '../ColorSwatch.vue'
import ImageGallery from '../ImageGallery.vue'
import SparklineChart from '../SparklineChart.vue'
import TagList from '../TagList.vue'
import {
  normalizeDisplayImages,
  type ImageDisplayLayout,
  type ImageDisplayShape,
  type ImageDisplaySize,
} from '../status-tone'
import type {
  BooleanPresentOptions,
  ColorPresentOptions,
  DateTimePresentOptions,
  IconPresentOptions,
  ImagePresentOptions,
  LinkPresentOptions,
  MoneyPresentOptions,
  NumberPresentOptions,
  PresentedNodeResult,
  ProgressPresentOptions,
  RatingPresentOptions,
  SparklinePresentOptions,
  StatusPresentOptions,
  TextPresentOptions,
} from './types'

export function isEmptyDisplayValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

export function presentTextValue(value: unknown, opts: TextPresentOptions = {}): PresentedNodeResult {
  if (Array.isArray(value)) {
    const items = value.filter((v) => v != null && v !== '').map(String)
    const node = items.length > 0 ? h(TagList, { items, limit: opts.tagLimit ?? 3 }) : null
    return {
      node,
      isEmpty: items.length === 0,
      copyValue: items.join(', '),
    }
  }

  const formatted = opts.formattedText ?? (value == null ? '' : String(value))
  const isEmpty = formatted === '' && isEmptyDisplayValue(value)
  if (isEmpty) {
    return { node: null, isEmpty: true }
  }

  const isTruncated = typeof opts.charLimit === 'number' && opts.charLimit > 0 && formatted.length > opts.charLimit
  const displayText = isTruncated ? `${formatted.slice(0, opts.charLimit)}…` : formatted
  const IconComp = opts.icon
  const iconPos = opts.iconPosition ?? 'before'

  let node: VNodeChild
  if (opts.badge) {
    const badgeCfg = typeof opts.badge === 'object' ? opts.badge : undefined
    const variant = badgeCfg?.variant ?? 'secondary'
    const badgeText = badgeCfg?.label ?? displayText
    node = h(Badge, { variant, class: opts.extraClass }, () => [
      IconComp && iconPos === 'before' ? h(IconComp, { 'data-icon': 'inline-start' }) : null,
      badgeText,
      IconComp && iconPos === 'after' ? h(IconComp, { 'data-icon': 'inline-end' }) : null,
    ])
  } else if (opts.isNegativeTrend !== undefined) {
    const TrendIcon = opts.isNegativeTrend ? TrendingDown : TrendingUp
    node = h(
      'span',
      {
        class: cn(
          'inline-flex items-center gap-1.5 tabular-nums',
          opts.isNegativeTrend && 'text-destructive',
          opts.extraClass,
        ),
      },
      [
        IconComp
          ? h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' })
          : h(TrendIcon, {
              class: cn('size-3.5 shrink-0', !opts.isNegativeTrend && 'text-primary'),
            }),
        h('span', displayText),
      ],
    )
  } else {
    const textSpan = h(
      'span',
      {
        class: cn(opts.mono && 'font-mono text-xs', opts.numeric && 'tabular-nums', opts.extraClass),
      },
      displayText,
    )
    node = IconComp
      ? h(
          'span',
          { class: 'inline-flex items-center gap-1.5' },
          iconPos === 'after'
            ? [textSpan, h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' })]
            : [h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' }), textSpan],
        )
      : textSpan
  }

  return {
    node,
    isEmpty: false,
    copyValue: formatted,
    autoTooltip: isTruncated ? formatted : undefined,
  }
}

export function presentStatusValue(value: unknown, opts: StatusPresentOptions = {}): PresentedNodeResult {
  if (isEmptyDisplayValue(value)) {
    return { node: null, isEmpty: true }
  }
  const labelText = opts.entry ? resolveLabel(opts.entry.label) : (opts.fallbackLabel ?? String(value ?? ''))

  const node = h(Badge, { variant: opts.entry?.variant ?? 'secondary' }, () => [
    opts.entry?.icon ? h(opts.entry.icon, { 'data-icon': 'inline-start' }) : null,
    labelText,
  ])

  return {
    node,
    isEmpty: false,
    copyValue: labelText,
    statusDot: opts.entry?.dot,
  }
}

export function presentBooleanValue(value: unknown, opts: BooleanPresentOptions = {}): PresentedNodeResult {
  const truthy = Boolean(value)
  const labelText = truthy
    ? (opts.trueLabel ?? i18n.global.t('table.ternary.yes'))
    : (opts.falseLabel ?? i18n.global.t('table.ternary.no'))

  const IconComp = truthy ? (opts.trueIcon ?? CheckCircle2) : (opts.falseIcon ?? XCircle)
  const variant = opts.variant ?? 'badge'

  let node: VNodeChild
  if (variant === 'icon') {
    node = h('span', { class: 'inline-flex items-center gap-1.5' }, [
      h(IconComp, {
        class: cn('size-4 shrink-0', truthy ? 'text-primary' : 'text-muted-foreground'),
        'aria-hidden': 'true',
      }),
      h('span', { class: 'sr-only' }, labelText),
    ])
  } else if (variant === 'text') {
    node = h(
      'span',
      {
        class: cn('text-sm', truthy ? 'font-medium text-foreground' : 'text-muted-foreground'),
      },
      labelText,
    )
  } else {
    node = h(Badge, { variant: truthy ? (opts.trueBadge ?? 'secondary') : (opts.falseBadge ?? 'outline') }, () => [
      h(IconComp, { 'data-icon': 'inline-start' }),
      labelText,
    ])
  }

  return {
    node,
    isEmpty: false,
    copyValue: labelText,
    autoTooltip: variant === 'icon' && !opts.hasExplicitTooltip ? labelText : undefined,
  }
}

export function presentLinkValue(value: unknown, opts: LinkPresentOptions = {}): PresentedNodeResult {
  const rawStr = value == null ? '' : String(value).trim()
  const linkKind = opts.kind ?? 'url'
  const external = opts.external ?? linkKind === 'url'

  let targetHref = (opts.href ?? rawStr).trim()
  if (targetHref) {
    const lowerHref = targetHref.toLowerCase()
    if (linkKind === 'email' && !lowerHref.startsWith('mailto:')) {
      targetHref = sanitizeLinkUrl(`mailto:${targetHref}`)
    } else if (linkKind === 'phone' && !lowerHref.startsWith('tel:')) {
      targetHref = sanitizeLinkUrl(`tel:${targetHref}`)
    } else if (linkKind === 'url') {
      const sanitized = sanitizeLinkUrl(targetHref)
      targetHref =
        sanitized ||
        (targetHref.includes(':') || targetHref.startsWith('//') ? '' : sanitizeLinkUrl(`https://${targetHref}`))
    } else {
      targetHref = sanitizeLinkUrl(targetHref)
    }
  }

  if (!targetHref) {
    return { node: null, isEmpty: true }
  }

  let displayText = opts.label ?? rawStr
  if (opts.stripProtocol && linkKind === 'url') {
    displayText = displayText.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  }

  const LeadingIcon = linkKind === 'email' ? Mail : linkKind === 'phone' ? Phone : null
  const node = h(
    'a',
    {
      href: targetHref,
      ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
      class: 'inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline',
      onClick: (event: MouseEvent) => event.stopPropagation(),
    },
    [
      LeadingIcon ? h(LeadingIcon, { class: 'size-3.5 shrink-0 text-muted-foreground' }) : null,
      h('span', { class: 'truncate' }, displayText),
      external ? h(ExternalLink, { class: 'size-3 shrink-0 text-muted-foreground' }) : null,
    ],
  )

  return {
    node,
    isEmpty: false,
    copyValue: rawStr || targetHref,
  }
}

export function presentIconValue(value: unknown, opts: IconPresentOptions = {}): PresentedNodeResult {
  const truthy = Boolean(value)
  const IconComp = opts.icon ?? (opts.boolean ? (truthy ? CheckCircle2 : XCircle) : undefined)
  if (!IconComp) {
    return {
      node: h('span', { class: 'text-muted-foreground' }, opts.placeholder ?? '—'),
      isEmpty: true,
    }
  }

  const trueColor = opts.colorScheme === 'entry' ? 'text-chart-2' : 'text-primary'
  const colorClass =
    opts.colorClass ?? (opts.boolean ? (truthy ? trueColor : 'text-muted-foreground') : 'text-foreground')

  const textClass = opts.colorScheme === 'entry' ? 'text-sm' : 'text-xs'
  const node = h('span', { class: 'inline-flex items-center gap-1.5' }, [
    h(IconComp, {
      class: cn('size-4 shrink-0', colorClass),
      'aria-hidden': opts.valueLabel ? 'true' : undefined,
    }),
    opts.valueLabel ? h('span', { class: textClass }, opts.valueLabel) : null,
  ])

  return {
    node,
    isEmpty: false,
    copyValue: opts.valueLabel,
  }
}

function resolveImageShape(
  opts: ImagePresentOptions,
  isMultiple: boolean,
  layout: ImageDisplayLayout,
): ImageDisplayShape {
  if (opts.shape) return opts.shape
  if (opts.circular !== undefined) return opts.circular ? 'circle' : 'rounded'
  return isMultiple && layout === 'stacked' ? 'circle' : 'rounded'
}

export function presentImageValue(value: unknown, opts: ImagePresentOptions = {}): PresentedNodeResult {
  const isMultiple = Array.isArray(value)
  const items = normalizeDisplayImages(value as never, opts.alt ?? '')
  const fallback = opts.fallback ?? ''

  if (items.length === 0 && !fallback) {
    return { node: null, isEmpty: true }
  }

  const resolvedLayout: ImageDisplayLayout = opts.layout ?? (opts.stacked === false ? 'strip' : 'stacked')
  const resolvedShape = resolveImageShape(opts, isMultiple, resolvedLayout)
  const resolvedSize: ImageDisplaySize = opts.thumbSize ?? (isMultiple ? 'sm' : 'default')

  const node = h(ImageGallery, {
    items,
    multiple: isMultiple,
    shape: resolvedShape,
    aspect: opts.aspect ?? 'square',
    size: resolvedSize,
    layout: resolvedLayout,
    limit: opts.limit ?? 3,
    ring: Boolean(opts.ring),
    fallback,
    preview: opts.preview ?? true,
    title: opts.title ?? '',
  })

  return {
    node,
    isEmpty: false,
    copyValue: items[0]?.src,
  }
}

export function presentColorValue(value: unknown, opts: ColorPresentOptions = {}): PresentedNodeResult {
  const colorStr = value == null ? '' : String(value).trim()
  if (!colorStr) {
    return { node: null, isEmpty: true }
  }
  return {
    node: h(ColorSwatch, { color: colorStr, showLabel: opts.showLabel ?? true }),
    isEmpty: false,
    copyValue: colorStr,
  }
}

export function presentDateTimeValue(value: unknown, opts: DateTimePresentOptions = {}): PresentedNodeResult {
  const iso = value == null ? '' : String(value).trim()
  if (!iso || !parseSafeDate(iso)) {
    return { node: null, isEmpty: true }
  }
  const activeLocale = opts.locale ?? i18n.global.locale.value
  const exactFormatted = formatUtcDateTime(iso, activeLocale, opts.pattern)
  const displayText =
    opts.customText ?? (opts.since ? (formatRelativeTime(iso, activeLocale) ?? exactFormatted) : exactFormatted)

  const node =
    opts.variant === 'entry'
      ? h('span', { class: 'tabular-nums' }, displayText)
      : h(
          'time',
          {
            datetime: iso,
            class: 'whitespace-nowrap text-muted-foreground tabular-nums',
          },
          displayText,
        )

  return {
    node,
    isEmpty: false,
    copyValue: exactFormatted !== '—' ? exactFormatted : undefined,
    autoTooltip: opts.since && exactFormatted && exactFormatted !== '—' ? exactFormatted : undefined,
  }
}

const NUMBER_DELTA_STYLES = {
  positive: { icon: TrendingUp, className: 'text-primary' },
  negative: { icon: TrendingDown, className: 'text-destructive' },
} as const

export function presentNumberValue(value: unknown, opts: NumberPresentOptions = {}): PresentedNodeResult {
  const num = typeof value === 'number' ? value : Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(num)) {
    return { node: null, isEmpty: true }
  }

  const activeLocale = opts.locale ?? i18n.global.locale.value
  let formatted = ''
  let suppressAffix = false
  if (opts.customText !== undefined) {
    formatted = opts.customText
  } else {
    const coreNum = formatNumber(num, activeLocale, opts.decimals)
    const signPrefix = opts.delta && num > 0 ? '+' : ''
    formatted = `${opts.prefix ?? ''}${signPrefix}${coreNum}${opts.suffix ?? ''}`
    suppressAffix = Boolean(opts.prefix || opts.suffix)
  }

  const trendKey = opts.delta && num !== 0 ? (num > 0 ? 'positive' : 'negative') : null
  const trendStyle = trendKey ? NUMBER_DELTA_STYLES[trendKey] : null

  const node = h(
    'span',
    {
      class: cn('inline-flex items-center gap-1 font-medium tabular-nums', trendStyle?.className),
    },
    [trendStyle ? h(trendStyle.icon, { class: 'size-3.5 shrink-0' }) : null, formatted],
  )

  return {
    node,
    isEmpty: false,
    copyValue: formatted,
    suppressAffix,
  }
}

export function presentMoneyValue(value: unknown, opts: MoneyPresentOptions = {}): PresentedNodeResult {
  const num = typeof value === 'number' ? value : Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(num)) {
    return { node: null, isEmpty: true }
  }

  const activeLocale = opts.locale ?? i18n.global.locale.value
  const centsVal = opts.cents === false ? Math.round(num * 100) : num
  const formatted = formatCurrencyCents(centsVal, activeLocale, opts.currency ?? 'CNY')

  return {
    node: h('span', { class: 'font-medium tabular-nums' }, formatted),
    isEmpty: false,
    copyValue: formatted,
  }
}

export function presentProgressValue(value: unknown, opts: ProgressPresentOptions = {}): PresentedNodeResult {
  const val = typeof value === 'number' ? value : Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(val)) {
    return { node: null, isEmpty: true }
  }

  const safeMax = opts.max && opts.max > 0 ? opts.max : 100
  const pct = clamp(Math.round((val / safeMax) * 100), 0, 100)
  const isLow = typeof opts.lowThreshold === 'number' && val <= opts.lowThreshold
  const labelText = opts.customLabel ?? (opts.showPercent ? `${pct}%` : `${val} / ${safeMax}`)

  const node = h('div', { class: cn('flex items-center', opts.compact ? 'min-w-28 gap-2' : 'min-w-36 gap-2.5') }, [
    h(Progress, {
      modelValue: pct,
      class: cn(
        opts.compact ? 'h-1.5 w-16 shrink-0' : 'flex-1',
        isLow && '**:data-[slot=progress-indicator]:bg-destructive',
      ),
    }),
    h(
      'span',
      {
        class: cn(
          'text-xs tabular-nums',
          opts.compact ? (isLow ? 'font-medium whitespace-nowrap' : 'whitespace-nowrap') : 'font-medium',
          isLow ? 'text-destructive' : 'text-muted-foreground',
        ),
      },
      labelText,
    ),
  ])

  return {
    node,
    isEmpty: false,
    copyValue: labelText,
  }
}

export function presentRatingValue(value: unknown, opts: RatingPresentOptions = {}): PresentedNodeResult {
  const num = typeof value === 'number' ? value : Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(num)) {
    return { node: null, isEmpty: true }
  }

  const maxStars = Math.max(1, opts.max ?? 5)
  const clamped = clamp(num, 0, maxStars)
  const filledCount = Math.round(clamped)

  const stars = Array.from({ length: maxStars }, (_, idx) =>
    h(Star, {
      class: cn('size-3.5 shrink-0', idx < filledCount ? 'fill-primary text-primary' : 'text-muted-foreground/30'),
      'aria-hidden': 'true',
    }),
  )

  const formattedScore = clamped.toFixed(1)
  const scoreNode =
    opts.showValue !== false
      ? h('span', { class: 'text-xs font-medium tabular-nums' }, formattedScore)
      : h('span', { class: 'sr-only' }, i18n.global.t('display.ratingAria', { value: formattedScore, max: maxStars }))

  const node = h('span', { class: 'inline-flex items-center gap-1.5' }, [
    h('span', { class: 'inline-flex items-center gap-0.5' }, stars),
    scoreNode,
    typeof opts.reviewCount === 'number'
      ? h('span', { class: 'text-xs text-muted-foreground tabular-nums' }, `(${opts.reviewCount})`)
      : null,
  ])

  return {
    node,
    isEmpty: false,
    copyValue: formattedScore,
  }
}

export function presentSparklineValue(value: unknown, opts: SparklinePresentOptions = {}): PresentedNodeResult {
  const values = Array.isArray(value)
    ? value
        .filter((item) => item != null && item !== '')
        .map((item) => Number(item))
        .filter(Number.isFinite)
    : []
  const node = h(SparklineChart, {
    values,
    showLatest: opts.showLatest ?? true,
    showDelta: opts.showDelta ?? true,
    formattedLatest: opts.formattedLatest,
    tone: opts.tone ?? 'auto',
  })

  return {
    node,
    isEmpty: values.length === 0,
  }
}
