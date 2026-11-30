<script setup lang="ts">
import { shallowRef } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import type { MapLegendItem } from './types'

export interface MapLegendHudProps {
  title?: string
  items: readonly MapLegendItem[]
  interactive?: boolean
  defaultCollapsed?: boolean
  class?: string
}

const {
  title = undefined,
  items,
  interactive = true,
  defaultCollapsed = false,
  class: className = undefined,
} = defineProps<MapLegendHudProps>()

const emit = defineEmits<{
  toggleItem: [id: string]
}>()

const { t } = useI18n()
const collapsed = shallowRef(defaultCollapsed)
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col gap-1.5 rounded-lg border bg-popover/90 p-2.5 text-xs text-popover-foreground shadow-md backdrop-blur-md',
        className,
      )
    "
    data-slot="map-legend-hud"
  >
    <div class="flex items-center justify-between gap-3">
      <span class="font-semibold">{{ title ?? t('map.legend') }}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        :aria-label="collapsed ? t('map.expand') : t('map.collapse')"
        @click="collapsed = !collapsed"
      >
        <ChevronDown v-if="collapsed" />
        <ChevronUp v-else />
      </Button>
    </div>

    <div v-if="!collapsed" class="flex flex-col gap-1">
      <Button
        v-for="item in items"
        :key="item.id"
        type="button"
        variant="ghost"
        size="xs"
        :disabled="!interactive"
        :class="
          cn(
            'h-auto w-full justify-between gap-3 px-1.5 py-1 text-left font-normal',
            interactive && 'cursor-pointer hover:bg-accent/70',
            item.active === false && 'opacity-45',
          )
        "
        @click="interactive && emit('toggleItem', item.id)"
      >
        <span class="flex items-center gap-2">
          <span
            class="size-2.5 shrink-0 rounded-full border border-background/60 shadow-2xs"
            :style="{ backgroundColor: item.color }"
          />
          <span class="font-medium">{{ item.label }}</span>
        </span>
        <span
          v-if="item.count !== undefined"
          class="font-mono text-[11px] text-muted-foreground tabular-nums"
        >
          {{ item.count }}
        </span>
      </Button>
    </div>
  </div>
</template>
