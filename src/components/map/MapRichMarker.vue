<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useId, watch } from 'vue'
import { MapPin } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { MapMarker, MapPopup } from '@/components/ui/map'
import { Separator } from '@/components/ui/separator'
import { cn } from 'cn'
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

const {
  id = undefined,
  coordinates,
  title = undefined,
  subtitle = undefined,
  address = undefined,
  badge = undefined,
  metricLabel = undefined,
  metricValue = undefined,
  variant = 'pin',
  tone = 'primary',
  selected = false,
  draggable = false,
  popupEnabled = true,
  popupMaxWidth = '280px',
  showTooltip = true,
} = defineProps<MapRichMarkerProps>()

const emit = defineEmits<{
  click: [event: MouseEvent]
  dragend: [coords: LngLatTuple]
  'update:coordinates': [coords: LngLatTuple]
}>()

const mapContext = tryUseMapContext()
const fallbackId = `marker-${useId()}`
const markerUid = computed(() => id ?? fallbackId)
const localOpen = shallowRef(false)
const hovered = shallowRef(false)

const isPopupOpen = computed(() => {
  if (!popupEnabled) return false
  if (mapContext) {
    return mapContext.activePopupId.value === markerUid.value
  }
  return localOpen.value
})

const toneStyle = computed(() => MAP_TONE_CLASSES[tone])

watch(
  () => selected,
  (isSelected) => {
    if (!popupEnabled) return
    if (isSelected) {
      if (mapContext) {
        mapContext.setActivePopup(markerUid.value)
      } else {
        localOpen.value = true
      }
    } else if (isPopupOpen.value) {
      handlePopupClose()
    }
  },
  { immediate: true },
)

function handleMarkerClick(event: MouseEvent) {
  event.stopPropagation()
  if (popupEnabled) {
    if (mapContext) {
      mapContext.setActivePopup(isPopupOpen.value ? null : markerUid.value)
    } else {
      localOpen.value = !localOpen.value
    }
  }
  emit('click', event)
}

function handlePopupClose() {
  if (mapContext && mapContext.activePopupId.value === markerUid.value) {
    mapContext.setActivePopup(null)
  }
  localOpen.value = false
}

onBeforeUnmount(() => {
  handlePopupClose()
})

function handleDragEnd(e: { lngLat: { lng: number; lat: number } }) {
  const next: LngLatTuple = [e.lngLat.lng, e.lngLat.lat]
  emit('update:coordinates', next)
  emit('dragend', next)
}
</script>

<template>
  <MapMarker
    :coordinates="coordinates"
    :draggable="draggable"
    :anchor="variant === 'pin' ? 'bottom' : 'center'"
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
        v-if="showTooltip && title && hovered && !isPopupOpen"
        class="pointer-events-none absolute bottom-full left-1/2 mb-1.5 max-w-48 -translate-x-1/2 truncate rounded-md bg-foreground px-2 py-0.5 text-xs font-medium text-background shadow-md"
      >
        {{ title }}
      </div>

      <!-- 形态 1：实时脉冲状态点 -->
      <template v-if="variant === 'pulse'">
        <span :class="cn('absolute size-7 animate-ping rounded-full opacity-75', toneStyle.ring)" />
        <span
          :class="
            cn(
              'relative flex size-3.5 items-center justify-center rounded-full border-2 shadow-sm transition-transform',
              toneStyle.dot,
              selected && 'scale-125 ring-2 ring-primary/40',
            )
          "
        />
      </template>

      <!-- 形态 2：极简圆点 -->
      <template v-else-if="variant === 'dot'">
        <span
          :class="
            cn(
              'size-3.5 rounded-full border-2 shadow-sm transition-transform group-hover:scale-125',
              toneStyle.dot,
              selected && 'scale-135 ring-2 ring-primary/40',
            )
          "
        />
      </template>

      <!-- 形态 3：数字/标签药丸徽标 -->
      <template v-else-if="variant === 'badge'">
        <span
          :class="
            cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold shadow-md transition-transform group-hover:scale-105',
              toneStyle.dot,
              selected && 'scale-110 ring-2 ring-primary/50',
            )
          "
        >
          <slot name="marker-content">
            <span>{{ badge ?? title ?? '•' }}</span>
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
              selected && '-translate-y-0.5 scale-115 ring-4 ring-primary/30',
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
    :coordinates="coordinates"
    :close-on-click="false"
    :max-width="popupMaxWidth"
    :offset="variant === 'pin' ? [0, -34] : [0, -14]"
    @close="handlePopupClose"
  >
    <slot name="popup">
      <div class="flex min-w-[180px] flex-col gap-1.5">
        <div class="flex items-start justify-between gap-2 pr-4">
          <div class="min-w-0">
            <p v-if="title" class="truncate text-sm font-semibold">{{ title }}</p>
            <p v-if="subtitle" class="truncate text-xs text-muted-foreground">
              {{ subtitle }}
            </p>
          </div>
          <Badge v-if="badge" variant="secondary" class="shrink-0 text-[10px]">
            {{ badge }}
          </Badge>
        </div>

        <p v-if="address" class="text-xs leading-relaxed text-muted-foreground">
          {{ address }}
        </p>

        <template v-if="metricValue !== undefined">
          <Separator />
          <div class="flex items-center justify-between text-xs">
            <span class="text-muted-foreground">{{ metricLabel }}</span>
            <span class="font-semibold tabular-nums">{{ metricValue }}</span>
          </div>
        </template>

        <p class="font-mono text-[11px] text-muted-foreground tabular-nums">
          {{ formatLngLat(coordinates) }}
        </p>
      </div>
    </slot>
  </MapPopup>
</template>
