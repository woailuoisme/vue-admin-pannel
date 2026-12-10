<script setup lang="ts" generic="TContext = unknown">
import { computed, type Component } from 'vue'
import { HelpCircle } from '@lucide/vue'
import { ActionButton, type ActionDef } from '@/components/action'
import { CopyButton, isEmptyDisplayValue } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { resolveSpanClass, type LayoutColumnSpan } from '@/lib/layout-grid'
import { cn } from 'cn'
import { useDetailListLoading } from './context'

const {
  label = undefined,
  hint = undefined,
  span = undefined,
  align = 'start',
  inline = false,
  value = undefined,
  emptyText = '—',
  mono = false,
  numeric = false,
  icon = undefined,
  copyable = false,
  copyValue = undefined,
  copyMessage = undefined,
  action = undefined,
  actionContext = undefined,
  loading: explicitLoading = undefined,
  class: className = undefined,
} = defineProps<{
  label?: string
  hint?: string
  span?: LayoutColumnSpan
  align?: 'start' | 'center' | 'end'
  inline?: boolean
  value?: unknown
  emptyText?: string
  mono?: boolean
  numeric?: boolean
  icon?: Component
  copyable?: boolean
  copyValue?: string
  copyMessage?: string
  action?: ActionDef<TContext>
  actionContext?: TContext
  loading?: boolean
  class?: string
}>()

const parentLoading = useDetailListLoading()
const isLoading = computed(() => explicitLoading ?? parentLoading.value)
const spanClass = computed(() => resolveSpanClass(span))

const alignClass = computed(() => {
  if (align === 'end') return 'items-end text-right'
  if (align === 'center') return 'items-center text-center'
  return 'items-start text-left'
})

const isEmptyValue = computed(() => isEmptyDisplayValue(value))
const displayText = computed(() => (isEmptyValue.value ? emptyText : String(value)))
const resolvedCopyText = computed(() => {
  if (!copyable) return undefined
  if (copyValue !== undefined) return copyValue
  return isEmptyValue.value ? undefined : String(value)
})
</script>

<template>
  <div
    data-slot="detail-item"
    :class="
      cn(
        'group/entry flex min-w-0 flex-col gap-1',
        spanClass,
        !inline && alignClass,
        inline && 'flex-row items-center justify-between gap-4',
        className,
      )
    "
  >
    <div v-if="label || hint || $slots['label-extra']" class="flex items-center gap-1.5">
      <span v-if="label" class="text-xs font-medium text-muted-foreground">{{ label }}</span>
      <SafeTooltip v-if="hint" :content="hint">
        <button
          type="button"
          class="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground/80 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          :aria-label="hint"
        >
          <HelpCircle class="size-3.5" />
        </button>
      </SafeTooltip>
      <slot name="label-extra" />
    </div>

    <Skeleton v-if="isLoading" class="h-5 w-2/3" />

    <div v-else class="flex max-w-full min-w-0 flex-wrap items-center gap-2">
      <slot>
        <component :is="icon" v-if="icon && !isEmptyValue" class="size-4 shrink-0 text-muted-foreground" />
        <span
          :class="
            cn(
              'text-sm break-words',
              isEmptyValue ? 'text-muted-foreground' : 'text-foreground',
              mono && !isEmptyValue && 'font-mono text-xs',
              numeric && !isEmptyValue && 'tabular-nums',
            )
          "
        >
          {{ displayText }}
        </span>
      </slot>

      <CopyButton v-if="resolvedCopyText" :text="resolvedCopyText" mode="hover" :custom-message="copyMessage" />

      <ActionButton
        v-if="action"
        :action="action"
        :context="actionContext as TContext"
        default-variant="ghost"
        default-size="xs"
      />
    </div>
  </div>
</template>
