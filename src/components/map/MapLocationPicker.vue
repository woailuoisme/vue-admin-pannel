<script setup lang="ts">
import { computed, ref } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Check, Copy, LocateFixed, MapPin, RotateCcw, Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { formatLngLat } from './geo'
import MapCanvas from './MapCanvas.vue'
import MapRichMarker from './MapRichMarker.vue'
import type { LngLatTuple, MapCanvasExpose, MapLocationPreset, MapPickedLocation } from './types'

export interface MapLocationPickerProps {
  modelValue?: MapPickedLocation | null
  presets?: readonly MapLocationPreset[]
  defaultCenter?: LngLatTuple
  defaultZoom?: number
  heightClass?: string
  disabled?: boolean
  readonly?: boolean
  placeholder?: string
  class?: string
}

const props = withDefaults(defineProps<MapLocationPickerProps>(), {
  modelValue: null,
  presets: () => [],
  defaultCenter: () => [121.4737, 31.2304],
  defaultZoom: 11,
  heightClass: 'h-[260px]',
  disabled: false,
  readonly: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: MapPickedLocation | null]
  pick: [location: MapPickedLocation]
}>()

const { t } = useI18n()
const canvasRef = ref<MapCanvasExpose | null>(null)
const keyword = ref('')
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })

const isInteractive = computed(() => !props.disabled && !props.readonly)

const activeCoords = computed<LngLatTuple>(() => {
  if (props.modelValue) {
    return [props.modelValue.lng, props.modelValue.lat]
  }
  return props.defaultCenter
})

const filteredPresets = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return props.presets
  return props.presets.filter(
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
    label: meta?.label ?? props.modelValue?.label,
    address: meta?.address ?? props.modelValue?.address,
  }
  emit('update:modelValue', next)
  emit('pick', next)
}

function handleCanvasClick(coords: LngLatTuple) {
  updateLocation(coords, {
    label: t('map.customPoint'),
    address: `${t('map.coordinateLabel')}: ${formatLngLat(coords)}`,
  })
}

function handleMarkerDrag(coords: LngLatTuple) {
  updateLocation(coords, {
    label: props.modelValue?.label ?? t('map.customPoint'),
    address: `${t('map.coordinateLabel')}: ${formatLngLat(coords)}`,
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
  emit('update:modelValue', null)
  canvasRef.value?.flyTo(props.defaultCenter, props.defaultZoom)
}

async function handleCopyCoords() {
  if (!props.modelValue) return
  try {
    await copy(formatLngLat([props.modelValue.lng, props.modelValue.lat], 6))
    notify.success(t('map.copiedCoords'))
  } catch {
    // 忽略无剪贴板权限环境
  }
}
</script>

<template>
  <div :class="cn('flex flex-col gap-2.5', props.class)" data-slot="map-location-picker">
    <!-- 搜索候选与快捷网点条 -->
    <div v-if="props.presets.length > 0 && isInteractive" class="flex flex-col gap-2">
      <InputGroup class="h-8">
        <InputGroupAddon>
          <Search class="size-3.5 text-muted-foreground" />
        </InputGroupAddon>
        <InputGroupInput
          v-model="keyword"
          :placeholder="props.placeholder ?? t('map.searchPresetPlaceholder')"
          class="h-8 text-xs"
        />
      </InputGroup>

      <ScrollArea class="max-h-24 rounded-md border bg-muted/20 p-1.5">
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="preset in filteredPresets"
            :key="preset.id"
            type="button"
            size="sm"
            :variant="props.modelValue?.label === preset.label ? 'secondary' : 'outline'"
            class="h-7 gap-1 px-2 text-xs"
            @click="selectPreset(preset)"
          >
            <MapPin data-icon="inline-start" />
            <span>{{ preset.label }}</span>
          </Button>
          <span v-if="filteredPresets.length === 0" class="px-2 py-1 text-xs text-muted-foreground">
            {{ t('map.noPresetMatch') }}
          </span>
        </div>
      </ScrollArea>
    </div>

    <!-- 交互选点地图 -->
    <MapCanvas
      ref="canvasRef"
      :center="activeCoords"
      :zoom="props.defaultZoom"
      :height-class="props.heightClass"
      :show-fullscreen="false"
      :show-scale="false"
      @click="handleCanvasClick"
    >
      <MapRichMarker
        v-if="props.modelValue"
        id="location-picker-pin"
        :coordinates="[props.modelValue.lng, props.modelValue.lat]"
        :title="props.modelValue.label ?? t('map.selectedLocation')"
        :address="props.modelValue.address"
        variant="pin"
        tone="primary"
        :draggable="isInteractive"
        :popup-enabled="false"
        @dragend="handleMarkerDrag"
      />

      <template #hud-top-left>
        <Badge variant="secondary" class="bg-popover/90 font-normal shadow-sm backdrop-blur-md">
          {{ isInteractive ? t('map.pickerHint') : t('map.readonlyHint') }}
        </Badge>
      </template>

      <template #hud-top-right>
        <div
          class="flex items-center gap-1 rounded-md border bg-popover/90 p-1 shadow-sm backdrop-blur-md"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :title="t('map.centerPin')"
            @click="canvasRef?.flyTo(activeCoords, 13)"
          >
            <LocateFixed />
          </Button>
          <Button
            v-if="props.modelValue && isInteractive"
            type="button"
            variant="ghost"
            size="icon-xs"
            :title="t('map.reset')"
            @click="handleReset"
          >
            <RotateCcw />
          </Button>
        </div>
      </template>
    </MapCanvas>

    <!-- 已选位置坐标与快速操作栏 -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs"
    >
      <div v-if="props.modelValue" class="flex min-w-0 flex-col gap-0.5">
        <span class="truncate font-medium">
          {{ props.modelValue.label ?? t('map.selectedLocation') }}
        </span>
        <span class="truncate text-muted-foreground">
          {{
            props.modelValue.address ??
            formatLngLat([props.modelValue.lng, props.modelValue.lat], 5)
          }}
        </span>
      </div>
      <span v-else class="text-muted-foreground">
        {{ t('map.noLocationPicked') }}
      </span>

      <div v-if="props.modelValue" class="flex items-center gap-1.5">
        <Badge variant="outline" class="font-mono text-[11px] tabular-nums">
          {{ formatLngLat([props.modelValue.lng, props.modelValue.lat], 4) }}
        </Badge>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          :title="t('map.copyCoords')"
          @click="handleCopyCoords"
        >
          <Check v-if="copied" class="text-emerald-500" />
          <Copy v-else />
        </Button>
      </div>
    </div>
  </div>
</template>
