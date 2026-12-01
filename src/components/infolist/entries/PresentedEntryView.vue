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
import { resolveLabel } from '@/lib/layout-grid'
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

const presented = computed<PresentedNodeResult>(() => {
  if (config.kind === 'icon') {
    const colorClass =
      typeof config.color === 'function' ? config.color(value, record) : config.color
    const valueLabel = config.valueLabel?.(value, record)
    if (config.boolean && !config.icon && !config.resolveIcon && !valueLabel && !colorClass) {
      return presentBooleanValue(value, { variant: 'icon' })
    }
    return presentIconValue(value, {
      boolean: config.boolean,
      icon: config.resolveIcon?.(value, record) ?? config.icon,
      colorClass,
      valueLabel,
      placeholder: placeholderText.value,
      colorScheme: 'entry',
    })
  }

  if (config.kind === 'image') {
    return presentImageValue(value, {
      alt: typeof config.alt === 'function' ? config.alt(record) : config.alt,
      fallback: typeof config.fallback === 'function' ? config.fallback(record) : config.fallback,
      shape: config.shape,
      aspect: config.aspect,
      thumbSize: config.thumbSize,
      layout: config.layout,
      preview: config.preview,
      circular: config.circular,
      stacked: config.stacked,
      ring: config.ring,
      limit: config.limit,
      title: resolveLabel(config.label),
    })
  }

  if (config.kind === 'color') {
    return presentColorValue(value, { showLabel: config.showLabel })
  }

  if (config.kind === 'progress') {
    const safeMax = typeof config.max === 'function' ? config.max(record) : (config.max ?? 100)
    const num = typeof value === 'number' ? value : Number(value)
    return presentProgressValue(value, {
      max: safeMax,
      lowThreshold: config.lowThreshold,
      showPercent: config.showPercent,
      customLabel:
        config.formatLabel && Number.isFinite(num)
          ? config.formatLabel(num, safeMax, record)
          : undefined,
    })
  }

  if (config.kind === 'rating') {
    return presentRatingValue(value, {
      max: config.max,
      showValue: config.showValue,
      reviewCount: config.reviewCount?.(record),
    })
  }

  if (config.kind === 'sparkline') {
    const values = Array.isArray(value) ? value.map(Number) : []
    const latest = values.length > 0 ? values[values.length - 1] : undefined
    return presentSparklineValue(value, {
      showLatest: config.showLatest,
      showDelta: config.showDelta,
      formattedLatest:
        latest !== undefined && config.formatValue ? config.formatValue(latest, record) : undefined,
      tone: config.tone,
    })
  }

  if (config.link) {
    return presentLinkValue(value, {
      kind: config.link.kind,
      href: config.link.href?.(value, record),
      label: config.link.label?.(value, record),
      external: config.link.external,
      stripProtocol: config.link.stripProtocol,
    })
  }

  if (config.money && !textCustomFormat.value) {
    const moneyCfg = typeof config.money === 'object' ? config.money : {}
    return presentMoneyValue(value, {
      cents: moneyCfg.cents,
      currency: moneyCfg.currency,
      locale: moneyCfg.locale ?? locale.value,
    })
  }

  if ((config.since || config.dateTime) && !textCustomFormat.value) {
    return presentDateTimeValue(value, {
      since: config.since,
      locale: locale.value,
      variant: 'entry',
    })
  }

  if (
    config.number &&
    !config.badge &&
    !config.limit &&
    !config.limitList &&
    !config.mono &&
    !config.icon &&
    !config.resolveIcon
  ) {
    const numCfg = typeof config.number === 'object' ? config.number : undefined
    return presentNumberValue(value, {
      decimals: numCfg?.decimals,
      locale: numCfg?.locale ?? locale.value,
      delta: numCfg?.trend,
      customText: textCustomFormat.value,
    })
  }

  const badgeCfg =
    typeof config.badge === 'object'
      ? {
          variant:
            typeof config.badge.variant === 'function'
              ? config.badge.variant(value, record)
              : config.badge.variant,
          label: config.badge.label?.(value, record),
        }
      : config.badge

  return presentTextValue(value, {
    formattedText: textCustomFormat.value,
    charLimit: config.limit,
    tagLimit: config.limitList,
    badge: badgeCfg,
    icon: config.resolveIcon?.(value, record) ?? config.icon,
    mono: config.mono,
    numeric: config.numeric || Boolean(config.number),
    extraClass: config.money ? 'font-medium' : undefined,
  })
})

type EntryAffixResolver =
  | string
  | ((val: unknown, rec: Record<string, unknown>) => string | undefined)

function resolveAffix(
  opt: unknown,
  val: unknown,
  rec: Record<string, unknown>,
): string | undefined {
  const resolver = opt as EntryAffixResolver | undefined
  return typeof resolver === 'function' ? resolver(val, rec) : resolver
}

const prefixText = computed(() =>
  presented.value.isEmpty || presented.value.suppressAffix
    ? undefined
    : resolveAffix(config.prefix, value, record),
)

const suffixText = computed(() =>
  presented.value.isEmpty || presented.value.suppressAffix
    ? undefined
    : resolveAffix(config.suffix, value, record),
)

const shellProps = computed(() =>
  resolveEntryShellProps(
    config,
    record,
    value,
    hideLabel,
    config.tooltip ? undefined : presented.value.autoTooltip,
  ),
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
            'font-medium text-foreground underline-offset-4 hover:underline',
            config.mono && 'font-mono text-xs',
            config.numeric && 'tabular-nums',
          )
        "
      >
        {{ presented.copyValue }}
      </RouterLink>
      <RenderVNode v-else :vnode="presented.node" />
    </span>

    <RenderVNode v-else :vnode="presented.node" />
  </InfolistEntryShell>
</template>
