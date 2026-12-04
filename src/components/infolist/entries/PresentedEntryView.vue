<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import {
  presentBooleanValue,
  presentColorValue,
  presentDateTimeValue,
  presentIconValue,
  presentImageValue,
  presentLinkValue,
  presentMoneyValue,
  presentNumberValue,
  presentProgressValue,
  presentRatingValue,
  presentSparklineValue,
  presentTextValue,
  StatusDot,
  type PresentedNodeResult,
} from '@/components/display'
import { RenderVNode } from '@/components/schema'
import { resolveLabel } from '@/lib/reactive'
import { cn } from 'cn'
import type {
  ColorEntryConfig,
  IconEntryConfig,
  ImageEntryConfig,
  ProgressEntryConfig,
  RatingEntryConfig,
  SparklineEntryConfig,
  TextEntryConfig,
} from '../types'
import { resolveEntryShellProps } from '../utils'
import InfolistEntryShell from './InfolistEntryShell.vue'

type PresentableEntryConfig =
  | TextEntryConfig
  | IconEntryConfig
  | ImageEntryConfig
  | ColorEntryConfig
  | ProgressEntryConfig
  | RatingEntryConfig
  | SparklineEntryConfig

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: PresentableEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const { locale } = useI18n()

const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')

const textCustomFormat = computed(() => {
  if (config.kind !== 'text' || !config.format) return undefined
  if (value === null || value === undefined || value === '') return undefined
  return config.format(value, record)
})

const routeTarget = computed(() => {
  if (config.kind !== 'text' || !config.to || config.badge || config.link) return undefined
  if (value === null || value === undefined || value === '') return undefined
  return typeof config.to === 'function' ? config.to(record) : config.to
})

const dotTone = computed(() => {
  if (config.kind !== 'text' || !config.statusDot) return undefined
  return typeof config.statusDot === 'function' ? config.statusDot(value, record) : config.statusDot
})

type PresentableKind = PresentableEntryConfig['kind']
type NonTextKind = Exclude<PresentableKind, 'text'>
type KindPresenterFn = (
  cfg: PresentableEntryConfig,
  val: unknown,
  rec: Record<string, unknown>,
  placeholder: string,
) => PresentedNodeResult

function defineKindPresenter<K extends NonTextKind>(
  fn: (
    cfg: Extract<PresentableEntryConfig, { kind: K }>,
    val: unknown,
    rec: Record<string, unknown>,
    placeholder: string,
  ) => PresentedNodeResult,
): KindPresenterFn {
  return fn as KindPresenterFn
}

const KIND_PRESENTERS: Record<NonTextKind, KindPresenterFn> = {
  icon: defineKindPresenter<'icon'>((cfg, val, rec, placeholder) => {
    const colorClass = typeof cfg.color === 'function' ? cfg.color(val, rec) : cfg.color
    const valueLabel = cfg.valueLabel?.(val, rec)
    if (cfg.boolean && !cfg.icon && !cfg.resolveIcon && !valueLabel && !colorClass) {
      return presentBooleanValue(val, { variant: 'icon' })
    }
    return presentIconValue(val, {
      boolean: cfg.boolean,
      icon: cfg.resolveIcon?.(val, rec) ?? cfg.icon,
      colorClass,
      valueLabel,
      placeholder,
      colorScheme: 'entry',
    })
  }),
  image: defineKindPresenter<'image'>((cfg, val, rec) =>
    presentImageValue(val, {
      alt: typeof cfg.alt === 'function' ? cfg.alt(rec) : cfg.alt,
      fallback: typeof cfg.fallback === 'function' ? cfg.fallback(rec) : cfg.fallback,
      shape: cfg.shape,
      aspect: cfg.aspect,
      thumbSize: cfg.thumbSize,
      layout: cfg.layout,
      preview: cfg.preview,
      circular: cfg.circular,
      stacked: cfg.stacked,
      ring: cfg.ring,
      limit: cfg.limit,
      title: resolveLabel(cfg.label),
    }),
  ),
  color: defineKindPresenter<'color'>((cfg, val) => presentColorValue(val, { showLabel: cfg.showLabel })),
  progress: defineKindPresenter<'progress'>((cfg, val, rec) => {
    const safeMax = typeof cfg.max === 'function' ? cfg.max(rec) : (cfg.max ?? 100)
    const num = typeof val === 'number' ? val : Number(val)
    const hasValue = val !== null && val !== undefined && val !== '' && Number.isFinite(num)
    return presentProgressValue(val, {
      max: safeMax,
      lowThreshold: cfg.lowThreshold,
      showPercent: cfg.showPercent,
      customLabel: cfg.formatLabel && hasValue ? cfg.formatLabel(num, safeMax, rec) : undefined,
    })
  }),
  rating: defineKindPresenter<'rating'>((cfg, val, rec) =>
    presentRatingValue(val, {
      max: cfg.max,
      showValue: cfg.showValue,
      reviewCount: cfg.reviewCount?.(rec),
    }),
  ),
  sparkline: defineKindPresenter<'sparkline'>((cfg, val, rec) => {
    const values = Array.isArray(val) ? val.map(Number) : []
    const latest = values.length > 0 ? values[values.length - 1] : undefined
    return presentSparklineValue(val, {
      showLatest: cfg.showLatest,
      showDelta: cfg.showDelta,
      formattedLatest: latest !== undefined && cfg.formatValue ? cfg.formatValue(latest, rec) : undefined,
      tone: cfg.tone,
    })
  }),
}

function hasTextDecoration(cfg: TextEntryConfig): boolean {
  return Boolean(cfg.badge || cfg.limit || cfg.limitList || cfg.mono || cfg.icon || cfg.resolveIcon)
}

function resolveTextBadge(cfg: TextEntryConfig, val: unknown, rec: Record<string, unknown>) {
  if (typeof cfg.badge !== 'object') return cfg.badge
  return {
    variant: typeof cfg.badge.variant === 'function' ? cfg.badge.variant(val, rec) : cfg.badge.variant,
    label: cfg.badge.label?.(val, rec),
  }
}

function presentTextEntry(
  cfg: TextEntryConfig,
  val: unknown,
  rec: Record<string, unknown>,
  currentLocale: string,
  customFormat: string | undefined,
): PresentedNodeResult {
  if (cfg.link) {
    return presentLinkValue(val, {
      kind: cfg.link.kind,
      href: cfg.link.href?.(val, rec),
      label: cfg.link.label?.(val, rec),
      external: cfg.link.external,
      stripProtocol: cfg.link.stripProtocol,
    })
  }

  if (cfg.money && !customFormat) {
    const moneyCfg = typeof cfg.money === 'object' ? cfg.money : {}
    return presentMoneyValue(val, {
      cents: moneyCfg.cents,
      currency: moneyCfg.currency,
      locale: moneyCfg.locale ?? currentLocale,
    })
  }

  if (cfg.since || cfg.dateTime) {
    return presentDateTimeValue(val, {
      since: cfg.since,
      locale: currentLocale,
      pattern: cfg.dateTimePattern,
      customText: customFormat,
      variant: 'entry',
    })
  }

  if (cfg.number && !hasTextDecoration(cfg)) {
    const numCfg = typeof cfg.number === 'object' ? cfg.number : undefined
    return presentNumberValue(val, {
      decimals: numCfg?.decimals,
      locale: numCfg?.locale ?? currentLocale,
      delta: numCfg?.trend,
      customText: customFormat,
    })
  }

  return presentTextValue(val, {
    formattedText: customFormat,
    charLimit: cfg.limit,
    tagLimit: cfg.limitList,
    badge: resolveTextBadge(cfg, val, rec),
    icon: cfg.resolveIcon?.(val, rec) ?? cfg.icon,
    mono: cfg.mono,
    numeric: cfg.numeric || Boolean(cfg.number),
    extraClass: cfg.money ? 'font-medium' : undefined,
  })
}

const presented = computed<PresentedNodeResult>(() => {
  if (config.kind === 'text') {
    return presentTextEntry(config, value, record, locale.value, textCustomFormat.value)
  }
  return KIND_PRESENTERS[config.kind](config, value, record, placeholderText.value)
})

type EntryAffixResolver = string | ((val: unknown, rec: Record<string, unknown>) => string | undefined)

function resolveAffix(opt: unknown, val: unknown, rec: Record<string, unknown>): string | undefined {
  const resolver = opt as EntryAffixResolver | undefined
  return typeof resolver === 'function' ? resolver(val, rec) : resolver
}

const prefixText = computed(() =>
  presented.value.isEmpty || presented.value.suppressAffix ? undefined : resolveAffix(config.prefix, value, record),
)

const suffixText = computed(() =>
  presented.value.isEmpty || presented.value.suppressAffix ? undefined : resolveAffix(config.suffix, value, record),
)

const shellProps = computed(() =>
  resolveEntryShellProps(config, record, value, hideLabel, config.tooltip ? undefined : presented.value.autoTooltip),
)
</script>

<template>
  <InfolistEntryShell
    v-bind="shellProps"
    :prefix="prefixText"
    :suffix="suffixText"
    :copyable="presented.isEmpty ? false : config.copyable"
    :copy-value="presented.isEmpty ? undefined : presented.copyValue"
  >
    <span v-if="presented.isEmpty" class="text-muted-foreground">
      {{ placeholderText }}
    </span>

    <span v-else-if="dotTone || routeTarget" class="inline-flex items-center gap-1.5">
      <StatusDot v-if="dotTone" :tone="dotTone" />
      <RouterLink
        v-if="routeTarget && config.kind === 'text'"
        :to="routeTarget"
        :class="
          cn(
            'inline-flex items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:underline',
            config.mono && 'font-mono text-xs',
            config.numeric && 'tabular-nums',
          )
        "
      >
        <RenderVNode :vnode="presented.node" />
      </RouterLink>
      <RenderVNode v-else :vnode="presented.node" />
    </span>

    <RenderVNode v-else :vnode="presented.node" />
  </InfolistEntryShell>
</template>
