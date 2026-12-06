<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { Check, Copy, LocateFixed, MapPin, RotateCcw, Search } from '@lucide/vue'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { cn } from 'cn'
import { formatLngLat } from './geo'
import MapCanvas from './MapCanvas.vue'
import MapRichMarker from './MapRichMarker.vue'
import type { LngLatTuple, MapCanvasExpose, MapLocationPreset, MapPickedLocation } from './types'
import { m } from '@/paraglide/messages'

export interface MapLocationPickerProps {
  presets?: readonly MapLocationPreset[]
  defaultCenter?: LngLatTuple
  defaultZoom?: number
  heightClass?: string
  disabled?: boolean
  readonly?: boolean
  placeholder?: string
  class?: string
}

const modelValue = defineModel<MapPickedLocation | null>({ default: null })

const {
  presets = [],
  defaultCenter = [121.4737, 31.2304],
  defaultZoom = 11,
  heightClass = 'h-[260px]',
  disabled = false,
  readonly = false,
  placeholder = undefined,
  class: className = undefined,
} = defineProps<MapLocationPickerProps>()

const emit = defineEmits<{
  pick: [location: MapPickedLocation]
}>()

const canvasRef = useTemplateRef<MapCanvasExpose>('canvasRef')
const keyword = shallowRef('')
const { copyText, copied } = useCopyWithToast()

const isInteractive = computed(() => !disabled && !readonly)

const activeCoords = computed<LngLatTuple>(() => {
  if (modelValue.value) {
    return [modelValue.value.lng, modelValue.value.lat]
  }
  return defaultCenter
})

const filteredPresets = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return presets
  return presets.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.address.toLowerCase().includes(q) ||
      (item.region?.toLowerCase().includes(q) ?? false),
  )
})

function updateLocation(coords: LngLatTuple, meta?: { label?: string; address?: string }) {
  if (!isInteractive.value) return
  const next: MapPickedLocation = {
    lng: Number(coords[0].toFixed(6)),
    lat: Number(coords[1].toFixed(6)),
    label: meta?.label ?? modelValue.value?.label,
    address: meta?.address ?? modelValue.value?.address,
  }
  modelValue.value = next
  emit('pick', next)
}

function handleCanvasClick(coords: LngLatTuple) {
  updateLocation(coords, {
    label: m.map_custom_point(),
    address: `${m.map_coordinate_label()}: ${formatLngLat(coords)}`,
  })
}

function handleMarkerDrag(coords: LngLatTuple) {
  updateLocation(coords, {
    label: modelValue.value?.label ?? m.map_custom_point(),
    address: `${m.map_coordinate_label()}: ${formatLngLat(coords)}`,
  })
}

function selectPreset(preset: MapLocationPreset) {
  if (!isInteractive.value) return
  updateLocation(preset.coordinates, {
    label: preset.label,
    address: preset.address,
  })
  canvasRef.value?.flyTo(preset.coordinates, 13)
}

function handleReset() {
  if (!isInteractive.value) return
  modelValue.value = null
  canvasRef.value?.flyTo(defaultCenter, defaultZoom)
}

function handleCopyCoords() {
  if (!modelValue.value) return
  void copyText(formatLngLat([modelValue.value.lng, modelValue.value.lat], 6), m.map_copied_coords())
}
</script>

<template>
  <div :class="cn('flex flex-col gap-2.5', className)" data-slot="map-location-picker">
    <!-- 搜索候选与快捷网点条 -->
    <div v-if="presets.length > 0 && isInteractive" class="flex flex-col gap-2">
      <InputGroup class="h-8">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          v-model="keyword"
          :placeholder="placeholder ?? m.map_search_preset_placeholder()"
          class="h-8 text-xs"
        />
      </InputGroup>

      <ScrollArea class="max-h-24 rounded-md border bg-muted/20 p-1.5">
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="preset in filteredPresets"
            :key="preset.id"
            type="button"
            size="xs"
            :variant="modelValue?.label === preset.label ? 'secondary' : 'outline'"
            @click="selectPreset(preset)"
          >
            <MapPin data-icon="inline-start" />
            <span>{{ preset.label }}</span>
          </Button>
          <span v-if="filteredPresets.length === 0" class="px-2 py-1 text-xs text-muted-foreground">
            {{ m.map_no_preset_match() }}
          </span>
        </div>
      </ScrollArea>
    </div>

    <!-- 交互选点地图 -->
    <MapCanvas
      ref="canvasRef"
      :center="activeCoords"
      :zoom="defaultZoom"
      :height-class="heightClass"
      :show-fullscreen="false"
      :show-scale="false"
      @click="handleCanvasClick"
    >
      <MapRichMarker
        v-if="modelValue"
        id="location-picker-pin"
        :coordinates="[modelValue.lng, modelValue.lat]"
        :title="modelValue.label ?? m.map_selected_location()"
        :address="modelValue.address"
        variant="pin"
        tone="primary"
        :draggable="isInteractive"
        :popup-enabled="false"
        @dragend="handleMarkerDrag"
      />

      <template #hud-top-left>
        <Badge variant="secondary" class="font-normal shadow-sm backdrop-blur-md">
          {{ isInteractive ? m.map_picker_hint() : m.map_readonly_hint() }}
        </Badge>
      </template>

      <template #hud-top-right>
        <div class="flex items-center gap-1 rounded-md border bg-popover/90 p-1 shadow-sm backdrop-blur-md">
          <SafeTooltip :content="m.map_center_pin()">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :aria-label="m.map_center_pin()"
              @click="canvasRef?.flyTo(activeCoords, 13)"
            >
              <LocateFixed />
            </Button>
          </SafeTooltip>
          <SafeTooltip v-if="modelValue && isInteractive" :content="m.map_reset()">
            <Button type="button" variant="ghost" size="icon-xs" :aria-label="m.map_reset()" @click="handleReset">
              <RotateCcw />
            </Button>
          </SafeTooltip>
        </div>
      </template>
    </MapCanvas>

    <!-- 已选位置坐标与快速操作栏 -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs">
      <div v-if="modelValue" class="flex min-w-0 flex-col gap-0.5">
        <span class="truncate font-medium">
          {{ modelValue.label ?? m.map_selected_location() }}
        </span>
        <span class="truncate text-muted-foreground">
          {{ modelValue.address ?? formatLngLat([modelValue.lng, modelValue.lat], 5) }}
        </span>
      </div>
      <span v-else class="text-muted-foreground">
        {{ m.map_no_location_picked() }}
      </span>

      <div v-if="modelValue" class="flex items-center gap-1.5">
        <Badge variant="outline" class="font-mono text-xs tabular-nums">
          {{ formatLngLat([modelValue.lng, modelValue.lat], 4) }}
        </Badge>
        <SafeTooltip :content="m.map_copy_coords()">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="m.map_copy_coords()"
            @click="handleCopyCoords"
          >
            <Check v-if="copied" class="text-chart-2" />
            <Copy v-else />
          </Button>
        </SafeTooltip>
      </div>
    </div>
  </div>
</template>
