<script setup lang="ts">
import { computed } from 'vue'
import { ActionButton, type Action } from '@/components/action'
import { CopyButton } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { cn } from 'cn'

const {
  label = undefined,
  hint = undefined,
  description = undefined,
  prefix = undefined,
  suffix = undefined,
  tooltip = undefined,
  copyable = false,
  copyValue = undefined,
  align = 'start',
  hideLabel = false,
  action = undefined,
  record = undefined,
} = defineProps<{
  label?: string
  hint?: string
  description?: string
  prefix?: string
  suffix?: string
  tooltip?: string
  copyable?: boolean | 'hover'
  copyValue?: string
  align?: 'start' | 'center' | 'end'
  hideLabel?: boolean
  action?: Action<Record<string, unknown>>
  record?: Record<string, unknown>
}>()

const alignClass = computed(() =>
  align === 'end'
    ? 'items-end text-right'
    : align === 'center'
      ? 'items-center text-center'
      : 'items-start text-left',
)

const copyMode = computed(() => (copyable === 'hover' ? 'hover' : 'always'))
const showCopyButton = computed(() => Boolean(copyable && copyValue))
</script>

<template>
  <div :class="cn('flex min-w-0 flex-col gap-1', alignClass)">
    <div v-if="!hideLabel && (label || hint)" class="flex items-center gap-2">
      <span class="text-xs font-medium text-muted-foreground">{{ label }}</span>
      <span v-if="hint" class="text-xs text-muted-foreground/80">{{ hint }}</span>
    </div>

    <div class="group/entry inline-flex max-w-full items-center gap-1.5 text-sm text-foreground">
      <SafeTooltip :content="tooltip">
        <span class="inline-flex max-w-full items-baseline gap-1">
          <span v-if="prefix" class="text-xs text-muted-foreground">{{ prefix }}</span>
          <slot />
          <span v-if="suffix" class="text-xs text-muted-foreground">{{ suffix }}</span>
        </span>
      </SafeTooltip>

      <CopyButton v-if="showCopyButton && copyValue" :text="copyValue" :mode="copyMode" />

      <ActionButton
        v-if="action && record"
        :action="action"
        :context="record"
        default-variant="ghost"
        default-size="xs"
      />
    </div>

    <span v-if="description" class="text-xs text-muted-foreground">{{ description }}</span>
  </div>
</template>
