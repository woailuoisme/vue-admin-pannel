<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { compact } from 'es-toolkit/array'
import { Badge } from '@/components/ui/badge'
import { formatCurrencyCents, formatRelativeTime, formatUtcDateTime } from '@/lib/format'
import { cn } from 'cn'
import { resolveInfoText } from '../factories'
import type { InfoStatusTone, TextEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const STATUS_DOT_MAP: Record<InfoStatusTone, string> = {
  success: 'bg-chart-2',
  warning: 'bg-chart-1',
  danger: 'bg-destructive',
  info: 'bg-primary',
  neutral: 'bg-muted-foreground/50',
}

const props = defineProps<{
  config: TextEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const { locale } = useI18n()

const isEmpty = computed(
  () => props.value === null || props.value === undefined || props.value === '',
)

const isList = computed(() => Array.isArray(props.value))
const listItems = computed(() =>
  Array.isArray(props.value) ? compact(props.value.map(String)) : [],
)
const listLimit = computed(() => props.config.limitList ?? 3)
const visibleList = computed(() => listItems.value.slice(0, listLimit.value))
const listOverflow = computed(() => Math.max(listItems.value.length - visibleList.value.length, 0))

const exactDateTime = computed(() => {
  if (!props.config.dateTime && !props.config.since) return ''
  return formatUtcDateTime(props.value == null ? '' : String(props.value), locale.value)
})

const formattedText = computed(() => {
  if (isEmpty.value) return ''
  if (props.config.format) {
    return props.config.format(props.value, props.record)
  }
  if (props.config.money) {
    const num = typeof props.value === 'number' ? props.value : Number(props.value)
    if (!Number.isFinite(num)) return ''
    const moneyCfg = typeof props.config.money === 'object' ? props.config.money : undefined
    const centsVal = moneyCfg?.cents === false ? Math.round(num * 100) : num
    return formatCurrencyCents(centsVal, locale.value, moneyCfg?.currency ?? 'CNY')
  }
  if (props.config.since) {
    return (
      formatRelativeTime(String(props.value), locale.value) ??
      formatUtcDateTime(String(props.value), locale.value)
    )
  }
  if (props.config.dateTime) {
    return formatUtcDateTime(String(props.value), locale.value)
  }
  return String(props.value)
})

const isTruncated = computed(
  () =>
    typeof props.config.limit === 'number' &&
    props.config.limit > 0 &&
    formattedText.value.length > props.config.limit,
)

const displayText = computed(() =>
  isTruncated.value ? `${formattedText.value.slice(0, props.config.limit)}…` : formattedText.value,
)

const resolvedTooltip = computed(() => {
  if (props.config.tooltip) {
    return typeof props.config.tooltip === 'function'
      ? props.config.tooltip(props.value, props.record)
      : props.config.tooltip
  }
  if (props.config.since && exactDateTime.value && exactDateTime.value !== '—') {
    return exactDateTime.value
  }
  if (isTruncated.value) return formattedText.value
  if (listOverflow.value > 0) return listItems.value.join(', ')
  return undefined
})

const dotTone = computed(() => {
  const opt = props.config.statusDot
  if (!opt) return undefined
  return typeof opt === 'function' ? opt(props.value, props.record) : opt
})

const iconComp = computed(
  () => props.config.resolveIcon?.(props.value, props.record) ?? props.config.icon,
)

const routeTarget = computed(() => {
  if (isEmpty.value || !props.config.to) return undefined
  return typeof props.config.to === 'function' ? props.config.to(props.record) : props.config.to
})

const badgeVariant = computed(() => {
  if (!props.config.badge || typeof props.config.badge !== 'object') return 'secondary'
  const v = props.config.badge.variant
  return typeof v === 'function' ? v(props.value, props.record) : (v ?? 'secondary')
})

const badgeText = computed(() => {
  if (typeof props.config.badge === 'object' && props.config.badge.label) {
    return props.config.badge.label(props.value, props.record)
  }
  return displayText.value
})
</script>

<template>
  <InfolistEntryShell
    :label="resolveInfoText(config.label)"
    :hint="resolveInfoText(config.hint)"
    :tooltip="resolvedTooltip"
    :copyable="isEmpty ? false : config.copyable"
    :copy-value="isEmpty ? undefined : formattedText || String(value)"
    :align="config.align"
    :hide-label="hideLabel"
  >
    <span v-if="isEmpty" class="text-muted-foreground">
      {{ resolveInfoText(config.placeholder) || '—' }}
    </span>

    <div v-else-if="isList" class="flex flex-wrap items-center gap-1">
      <Badge v-for="item in visibleList" :key="item" variant="secondary">
        {{ item }}
      </Badge>
      <Badge v-if="listOverflow > 0" variant="outline">+{{ listOverflow }}</Badge>
    </div>

    <span v-else class="inline-flex items-center gap-1.5">
      <span
        v-if="dotTone"
        :class="cn('inline-block size-2 shrink-0 rounded-full', STATUS_DOT_MAP[dotTone])"
        aria-hidden="true"
      />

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
            (config.mono || config.money) && 'tabular-nums',
            config.mono && 'font-mono text-xs',
            config.numeric && 'tabular-nums',
            config.money && 'font-medium',
          )
        "
      >
        <component :is="iconComp" v-if="iconComp" class="size-3.5 shrink-0 text-muted-foreground" />
        <span>{{ displayText }}</span>
      </span>
    </span>
  </InfolistEntryShell>
</template>
