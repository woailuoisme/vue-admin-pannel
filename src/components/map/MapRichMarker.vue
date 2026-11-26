<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { MapPin } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { MapMarker, MapPopup } from '@/components/ui/map'
import { cn } from '@/lib/utils'
import { formatLngLat, MAP_TONE_CLASSES } from './geo'
import type { LngLatTuple, MapMarkerVariant, MapTone } from './types'
import { tryUseMapContext } from './useMapContext'

export interface MapRichMarkerProps {
  id?: string
  coordinates: LngLatTuple
  title?: string
  subtitle?: string
  address?: string
  badge?: string
  metricLabel?: string
  metricValue?: string | number
  variant?: MapMarkerVariant
  tone?: MapTone
  selected?: boolean
  draggable?: boolean
  popupEnabled?: boolean
  popupMaxWidth?: string
  /** 是否在悬停时展示紧凑提示条 */
  showTooltip?: boolean
}

const props = withDefaults(defineProps<MapRichMarkerProps>(), {
  variant: 'pin',
  tone: 'primary',
  selected: false,
  draggable: false,
  popupEnabled: true,
  popupMaxWidth: '280px',
  showTooltip: true,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
  dragend: [coords: LngLatTuple]
  'update:coordinates': [coords: LngLatTuple]
}>()

const mapContext = tryUseMapContext()
const markerUid = props.id ?? `marker-${useId()}`
const localOpen = ref(false)
const hovered = ref(false)

const isPopupOpen = computed(() => {
  if (!props.popupEnabled) return false
  if (mapContext) {
    return mapContext.activePopupId.value === markerUid
  }
  return localOpen.value
})

const toneStyle = computed(() => MAP_TONE_CLASSES[props.tone])

watch(
  () => props.selected,
  (isSelected) => {
    if (isSelected && props.popupEnabled && mapContext) {
      mapContext.setActivePopup(markerUid)
    }
  },
)

function handleMarkerClick(event: MouseEvent) {
  event.stopPropagation()
  if (props.popupEnabled) {
    if (mapContext) {
      mapContext.setActivePopup(isPopupOpen.value ? null : markerUid)
    } else {
      localOpen.value = !localOpen.value
    }
  }
  emit('click', event)
}

function handlePopupClose() {
  if (mapContext && mapContext.activePopupId.value === markerUid) {
    mapContext.setActivePopup(null)
  }
  localOpen.value = false
}

function handleDragEnd(e: { lngLat: { lng: number; lat: number } }) {
  const next: LngLatTuple = [e.lngLat.lng, e.lngLat.lat]
  emit('update:coordinates', next)
  emit('dragend', next)
}
</script>

<template>
  <MapMarker
    :coordinates="props.coordinates"
    :draggable="props.draggable"
    :anchor="props.variant === 'pin' ? 'bottom' : 'center'"
    @click="handleMarkerClick"
    @dragend="handleDragEnd"
  >
    <div
      class="group relative flex cursor-pointer items-center justify-center select-none"
      @mouseenter="hovered = true"
      @mouseleave="hovered = false"
    >
      <!-- 悬停紧凑提示 -->
      <div
        v-if="props.showTooltip && props.title && hovered && !isPopupOpen"
        class="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-0.5 text-[11px] font-medium text-background shadow-md"
      >
        {{ props.title }}
      </div>

      <!-- 形态 1：实时脉冲状态点 -->
      <template v-if="props.variant === 'pulse'">
        <span :class="cn('absolute size-7 animate-ping rounded-full opacity-75', toneStyle.ring)" />
        <span
          :class="
            cn(
              'relative flex size-3.5 items-center justify-center rounded-full border-2 shadow-sm transition-transform',
              toneStyle.dot,
              props.selected && 'scale-125 ring-2 ring-primary/40',
            )
          "
        />
      </template>

      <!-- 形态 2：极简圆点 -->
      <template v-else-if="props.variant === 'dot'">
        <span
          :class="
            cn(
              'size-3.5 rounded-full border-2 shadow-sm transition-transform group-hover:scale-125',
              toneStyle.dot,
              props.selected && 'scale-135 ring-2 ring-primary/40',
            )
          "
        />
      </template>

      <!-- 形态 3：数字/标签药丸徽标 -->
      <template v-else-if="props.variant === 'badge'">
        <span
          :class="
            cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold shadow-md transition-transform group-hover:scale-105',
              toneStyle.dot,
              props.selected && 'scale-110 ring-2 ring-primary/50',
            )
          "
        >
          <slot name="marker-content">
            <span>{{ props.badge ?? props.title ?? '•' }}</span>
          </slot>
        </span>
      </template>

      <!-- 形态 4：经典大头针 Pin -->
      <template v-else>
        <div
          :class="
            cn(
              'flex size-8 items-center justify-center rounded-full border-2 shadow-md transition-transform group-hover:-translate-y-0.5 group-hover:scale-105',
              toneStyle.dot,
              props.selected && '-translate-y-0.5 scale-115 ring-4 ring-primary/30',
            )
          "
        >
          <slot name="marker-content">
            <MapPin class="size-4" />
          </slot>
        </div>
      </template>
    </div>
  </MapMarker>

  <MapPopup
    v-if="isPopupOpen"
    :coordinates="props.coordinates"
    :close-on-click="false"
    :max-width="props.popupMaxWidth"
    :offset="props.variant === 'pin' ? [0, -34] : [0, -14]"
    @close="handlePopupClose"
  >
    <slot name="popup">
      <div class="flex min-w-[180px] flex-col gap-1.5">
        <div class="flex items-start justify-between gap-2 pr-4">
          <div class="min-w-0">
            <p v-if="props.title" class="truncate text-sm font-semibold">{{ props.title }}</p>
            <p v-if="props.subtitle" class="truncate text-xs text-muted-foreground">
              {{ props.subtitle }}
            </p>
          </div>
          <Badge v-if="props.badge" variant="secondary" class="shrink-0 text-[10px]">
            {{ props.badge }}
          </Badge>
        </div>

        <p v-if="props.address" class="text-xs leading-relaxed text-muted-foreground">
          {{ props.address }}
        </p>

        <div
          v-if="props.metricValue !== undefined"
          class="flex items-center justify-between border-t pt-1.5 text-xs"
        >
          <span class="text-muted-foreground">{{ props.metricLabel }}</span>
          <span class="font-semibold tabular-nums">{{ props.metricValue }}</span>
        </div>

        <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
          {{ formatLngLat(props.coordinates) }}
        </p>
      </div>
    </slot>
  </MapPopup>
</template>
