<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink, Mail, Phone, TrendingDown, TrendingUp } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { compact } from 'es-toolkit/array'
import { StatusDot, TagList } from '@/components/display'
import { Badge } from '@/components/ui/badge'
import {
  formatCurrencyCents,
  formatNumber,
  formatRelativeTime,
  formatUtcDateTime,
} from '@/lib/format'
import { resolveLabel } from '@/lib/layout-grid'
import { cn } from 'cn'
import type { TextEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: TextEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const { locale } = useI18n()

const isEmpty = computed(() => value === null || value === undefined || value === '')
const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)
const prefixText = computed(() =>
  isEmpty.value
    ? undefined
    : typeof config.prefix === 'function'
      ? config.prefix(value, record)
      : config.prefix,
)
const suffixText = computed(() =>
  isEmpty.value
    ? undefined
    : typeof config.suffix === 'function'
      ? config.suffix(value, record)
      : config.suffix,
)

const isList = computed(() => Array.isArray(value))
const listItems = computed(() => (Array.isArray(value) ? compact(value.map(String)) : []))
const listLimit = computed(() => config.limitList ?? 3)

const exactDateTime = computed(() => {
  if (!config.dateTime && !config.since) return ''
  return formatUtcDateTime(value == null ? '' : String(value), locale.value)
})

const isNegativeNumber = computed(() => {
  if (!config.number) return false
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) && num < 0
})

const showTrend = computed(() => Boolean(typeof config.number === 'object' && config.number.trend))

const formattedText = computed(() => {
  if (isEmpty.value) return ''
  if (config.format) {
    return config.format(value, record)
  }
  if (config.money) {
    const num = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(num)) return ''
    const moneyCfg = typeof config.money === 'object' ? config.money : undefined
    const centsVal = moneyCfg?.cents === false ? Math.round(num * 100) : num
    return formatCurrencyCents(
      centsVal,
      moneyCfg?.locale ?? locale.value,
      moneyCfg?.currency ?? 'CNY',
    )
  }
  if (config.number) {
    const num = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(num)) return ''
    const numCfg = typeof config.number === 'object' ? config.number : undefined
    return formatNumber(num, numCfg?.locale ?? locale.value, numCfg?.decimals ?? 0)
  }
  if (config.since) {
    return (
      formatRelativeTime(String(value), locale.value) ??
      formatUtcDateTime(String(value), locale.value)
    )
  }
  if (config.dateTime) {
    return formatUtcDateTime(String(value), locale.value)
  }
  return String(value)
})

const isTruncated = computed(
  () =>
    typeof config.limit === 'number' &&
    config.limit > 0 &&
    formattedText.value.length > config.limit,
)

const displayText = computed(() => {
  if (config.link) {
    const rawStr = value == null ? '' : String(value).trim()
    let txt = config.link.label ? config.link.label(value, record) : rawStr
    if (config.link.stripProtocol && (config.link.kind ?? 'url') === 'url') {
      txt = txt.replace(/^https?:\/\//i, '').replace(/\/$/, '')
    }
    return txt
  }
  return isTruncated.value ? `${formattedText.value.slice(0, config.limit)}…` : formattedText.value
})

const linkHref = computed(() => {
  if (!config.link || isEmpty.value) return undefined
  const rawStr = String(value).trim()
  let targetHref = config.link.href ? config.link.href(value, record) : rawStr
  const kind = config.link.kind ?? 'url'
  if (targetHref) {
    if (kind === 'email' && !targetHref.startsWith('mailto:')) targetHref = `mailto:${targetHref}`
    else if (kind === 'phone' && !targetHref.startsWith('tel:')) targetHref = `tel:${targetHref}`
    else if (kind === 'url' && !/^(https?:\/\/|\/|mailto:|tel:)/i.test(targetHref)) {
      targetHref = `https://${targetHref}`
    }
  }
  return targetHref || undefined
})

const linkLeadingIcon = computed(() => {
  const kind = config.link?.kind
  if (kind === 'email') return Mail
  if (kind === 'phone') return Phone
  return null
})

const resolvedTooltip = computed(() => {
  if (config.tooltip) {
    return typeof config.tooltip === 'function' ? config.tooltip(value, record) : config.tooltip
  }
  if (config.since && exactDateTime.value && exactDateTime.value !== '—') {
    return exactDateTime.value
  }
  if (isTruncated.value) return formattedText.value
  return undefined
})

const dotTone = computed(() => {
  const opt = config.statusDot
  if (!opt) return undefined
  return typeof opt === 'function' ? opt(value, record) : opt
})

const iconComp = computed(() => config.resolveIcon?.(value, record) ?? config.icon)

const routeTarget = computed(() => {
  if (isEmpty.value || !config.to) return undefined
  return typeof config.to === 'function' ? config.to(record) : config.to
})

const badgeVariant = computed(() => {
  if (!config.badge || typeof config.badge !== 'object') return 'secondary'
  const v = config.badge.variant
  return typeof v === 'function' ? v(value, record) : (v ?? 'secondary')
})

const badgeText = computed(() => {
  if (typeof config.badge === 'object' && config.badge.label) {
    return config.badge.label(value, record)
  }
  return displayText.value
})
</script>

<template>
  <InfolistEntryShell
    :label="labelText"
    :hint="hintText"
    :description="descriptionText"
    :prefix="prefixText"
    :suffix="suffixText"
    :tooltip="resolvedTooltip"
    :copyable="isEmpty ? false : config.copyable"
    :copy-value="isEmpty ? undefined : formattedText || String(value)"
    :align="config.align"
    :hide-label="hideLabel"
    :action="config.action"
    :record="record"
  >
    <span v-if="isEmpty" class="text-muted-foreground">
      {{ placeholderText }}
    </span>

    <TagList v-else-if="isList" :items="listItems" :limit="listLimit" />

    <a
      v-else-if="config.link && linkHref"
      :href="linkHref"
      :target="config.link.external ? '_blank' : undefined"
      :rel="config.link.external ? 'noopener noreferrer' : undefined"
      class="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
    >
      <component
        :is="linkLeadingIcon"
        v-if="linkLeadingIcon"
        class="size-3.5 shrink-0 text-muted-foreground"
      />
      <span class="truncate">{{ displayText }}</span>
      <ExternalLink v-if="config.link.external" class="size-3 shrink-0 text-muted-foreground" />
    </a>

    <span v-else class="inline-flex items-center gap-1.5">
      <StatusDot v-if="dotTone" :tone="dotTone" />

      <Badge v-if="config.badge" :variant="badgeVariant">
        <component :is="iconComp" v-if="iconComp" data-icon="inline-start" />
        <span>{{ badgeText }}</span>
      </Badge>

      <RouterLink
        v-else-if="routeTarget"
        :to="routeTarget"
        :class="
          cn(
            'font-medium text-foreground underline-offset-4 hover:underline',
            config.mono && 'font-mono text-xs',
            config.numeric && 'tabular-nums',
          )
        "
      >
        {{ displayText }}
      </RouterLink>

      <span
        v-else
        :class="
          cn(
            'inline-flex items-center gap-1.5',
            (config.mono || config.money || config.number) && 'tabular-nums',
            config.mono && 'font-mono text-xs',
            config.numeric && 'tabular-nums',
            config.money && 'font-medium',
            showTrend && isNegativeNumber && 'text-destructive',
          )
        "
      >
        <component :is="iconComp" v-if="iconComp" class="size-3.5 shrink-0 text-muted-foreground" />
        <template v-else-if="showTrend">
          <TrendingDown v-if="isNegativeNumber" class="size-3.5 shrink-0" />
          <TrendingUp v-else class="size-3.5 shrink-0 text-primary" />
        </template>
        <span>{{ displayText }}</span>
      </span>
    </span>
  </InfolistEntryShell>
</template>
