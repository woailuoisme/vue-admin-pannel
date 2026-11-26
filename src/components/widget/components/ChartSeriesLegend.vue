<script setup lang="ts">
import { cn } from 'cn'

export interface LegendSeriesEntry {
  key: string
  label: string
  color: string
}

const {
  items,
  hiddenKeys,
  hoveredKey = null,
} = defineProps<{
  items: readonly LegendSeriesEntry[]
  hiddenKeys: ReadonlySet<string>
  hoveredKey?: string | null
}>()

const emit = defineEmits<{
  toggle: [key: string]
  hover: [key: string | null]
}>()
</script>

<template>
  <div v-if="items.length > 0" class="flex flex-wrap items-center justify-center gap-2 pt-3">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      :aria-pressed="!hiddenKeys.has(item.key)"
      :class="
        cn(
          'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-opacity',
          hiddenKeys.has(item.key)
            ? 'border-dashed opacity-45 line-through'
            : 'border-border bg-background hover:bg-muted/60',
          hoveredKey && hoveredKey !== item.key && !hiddenKeys.has(item.key) && 'opacity-55',
        )
      "
      @click="emit('toggle', item.key)"
      @pointerenter="emit('hover', item.key)"
      @pointerleave="emit('hover', null)"
    >
      <span
        class="size-2 shrink-0 rounded-full"
        :style="{ backgroundColor: item.color }"
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
    </button>
  </div>
</template>
