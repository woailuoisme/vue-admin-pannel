<script setup lang="ts">
import {
  computed,
  onScopeDispose,
  readonly,
  shallowReadonly,
  shallowRef,
  useTemplateRef,
  watch,
  type StyleValue,
} from 'vue'
import { VLayerMaplibreRoute } from '@geoql/v-maplibre'
import { useThrottler } from '@tanstack/vue-pacer'
import { useColorMode, useResizeObserver } from '@vueuse/core'
import { AlertTriangle, RefreshCw, Ruler, X } from '@lucide/vue'
import type { Map as MaplibreMap, MapMouseEvent, MapOptions } from 'maplibre-gl'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Map, MapControls, MapMarker } from '@/components/ui/map'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import { computeRouteDistanceKm, MAP_TONE_HEX, resolveMapStylePair } from './geo'
import type { LngLatTuple, MapCanvasExpose, MapHudPosition, MapStylePair, MapThemePreset } from './types'
import { createMapCommands, provideMapContext } from './useMapContext'
import { m } from '@/paraglide/messages'

export interface MapCanvasProps {
  center?: LngLatTuple
  zoom?: number
  bearing?: number
  pitch?: number
  minZoom?: number
  maxZoom?: number
  preset?: MapThemePreset
  styles?: MapStylePair
  options?: Partial<MapOptions>
  supportPmtiles?: boolean
  /** 容器预设高度类或内联样式 */
  heightClass?: string
  showControls?: boolean
  controlsPosition?: MapHudPosition
  showScale?: boolean
  showGeolocate?: boolean
  showFullscreen?: boolean
  /** 首次加载或手动拟合的目标点集合 */
  fitCoordinates?: readonly LngLatTuple[]
  fitPadding?: number
  loading?: boolean
  class?: string
  style?: StyleValue
}

const {
  center = [116.4074, 39.9042],
  zoom = 4,
  bearing = 0,
  pitch = 0,
  minZoom = undefined,
  maxZoom = undefined,
  preset = 'auto',
  styles = undefined,
  options = undefined,
  supportPmtiles = false,
  heightClass = 'min-h-[340px] h-full',
  showControls = true,
  controlsPosition = 'bottom-right',
  showScale = true,
  showGeolocate = false,
  showFullscreen = true,
  fitCoordinates = undefined,
  fitPadding = 48,
  loading = false,
  class: className = undefined,
  style = undefined,
} = defineProps<MapCanvasProps>()

const emit = defineEmits<{
  load: [map: MaplibreMap]
  click: [coords: LngLatTuple, event: MapMouseEvent]
  move: [event: MapMouseEvent]
  zoom: [event: MapMouseEvent]
  measureChange: [distanceKm: number, points: LngLatTuple[]]
}>()

const colorMode = useColorMode()

const containerRef = useTemplateRef<HTMLElement>('containerRef')
const mapInstance = shallowRef<MaplibreMap | null>(null)
const isLoaded = shallowRef(false)
const hasError = shallowRef(false)
const activePreset = shallowRef<MapThemePreset>(preset)
const activePopupId = shallowRef<string | null>(null)
const measuring = shallowRef(false)
const measurePoints = shallowRef<LngLatTuple[]>([])
const mapRenderKey = shallowRef(0)

watch(
  () => preset,
  (next) => {
    activePreset.value = next
  },
)

const isDark = computed(() => colorMode.state.value === 'dark')

const effectiveStyles = computed<MapStylePair>(() => {
  if (styles) return styles
  if (activePreset.value === 'auto') {
    return isDark.value ? resolveMapStylePair('dark-matter') : resolveMapStylePair('positron')
  }
  return resolveMapStylePair(activePreset.value)
})

const commands = createMapCommands(mapInstance, () => Math.max(zoom, 10))
const resizeThrottler = useThrottler(
  () => {
    commands.resize()
  },
  { wait: 120 },
)

useResizeObserver(containerRef, () => {
  resizeThrottler.maybeExecute()
})

function setPreset(nextPreset: MapThemePreset) {
  activePreset.value = nextPreset
}

function setActivePopup(id: string | null) {
  activePopupId.value = id
}

function toggleMeasure() {
  measuring.value = !measuring.value
  if (!measuring.value) {
    measurePoints.value = []
    emit('measureChange', 0, [])
  }
}

function clearMeasure() {
  measurePoints.value = []
  emit('measureChange', 0, [])
}

const measureDistanceKm = computed(() => computeRouteDistanceKm(measurePoints.value))

provideMapContext({
  map: shallowReadonly(mapInstance),
  isLoaded: readonly(isLoaded),
  hasError: readonly(hasError),
  activePreset: shallowReadonly(activePreset),
  activePopupId: shallowReadonly(activePopupId),
  measuring: shallowReadonly(measuring),
  measurePoints: shallowReadonly(measurePoints),
  flyTo: commands.flyTo,
  fitPoints: commands.fitPoints,
  zoomBy: commands.zoomBy,
  resetNorth: commands.resetNorth,
  resize: commands.resize,
  setPreset,
  setActivePopup,
  toggleMeasure,
  clearMeasure,
})

function onMapError() {
  hasError.value = true
}

function detachErrorListener(instance: MaplibreMap | null) {
  if (!instance || typeof instance.off !== 'function') return
  instance.off('error', onMapError)
}

function handleMapLoad(map: MaplibreMap) {
  detachErrorListener(mapInstance.value)
  mapInstance.value = map
  isLoaded.value = true
  hasError.value = false

  if (typeof map.on === 'function') {
    map.on('error', onMapError)
  }

  emit('load', map)
}

const fitSignature = computed(() =>
  fitCoordinates && fitCoordinates.length > 0
    ? fitCoordinates.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';')
    : '',
)

let lastFittedSig = ''

watch(
  [isLoaded, fitSignature],
  ([loaded, sig]) => {
    if (!loaded) {
      lastFittedSig = ''
      return
    }
    if (sig && sig !== lastFittedSig && fitCoordinates && fitCoordinates.length > 0) {
      lastFittedSig = sig
      commands.fitPoints(fitCoordinates, { padding: fitPadding })
    }
  },
  { flush: 'post' },
)

function handleMapClick(event: MapMouseEvent) {
  const coords: LngLatTuple = [event.lngLat.lng, event.lngLat.lat]

  if (measuring.value) {
    const next = [...measurePoints.value, coords]
    measurePoints.value = next
    emit('measureChange', computeRouteDistanceKm(next), next)
    return
  }

  setActivePopup(null)
  emit('click', coords, event)
}

function handleRetry() {
  detachErrorListener(mapInstance.value)
  mapInstance.value = null
  hasError.value = false
  isLoaded.value = false
  mapRenderKey.value += 1
}

onScopeDispose(() => {
  detachErrorListener(mapInstance.value)
  mapInstance.value = null
})

defineExpose<MapCanvasExpose>({
  getMap: () => mapInstance.value,
  flyTo: (coords, targetZoom) => commands.flyTo(coords, targetZoom === undefined ? undefined : { zoom: targetZoom }),
  fitPoints: (points, padding) => commands.fitPoints(points, padding === undefined ? undefined : { padding }),
  resize: commands.resize,
})
</script>

<template>
  <div
    ref="containerRef"
    :class="
      cn(
        'admin-map-canvas @container relative w-full overflow-hidden rounded-lg border bg-card text-card-foreground',
        heightClass,
        measuring && 'cursor-crosshair',
        className,
      )
    "
    :style="style"
    data-slot="map-canvas"
  >
    <Map
      :key="mapRenderKey"
      :center="center"
      :zoom="zoom"
      :bearing="bearing"
      :pitch="pitch"
      :min-zoom="minZoom"
      :max-zoom="maxZoom"
      :styles="effectiveStyles"
      :options="options"
      :support-pmtiles="supportPmtiles"
      class="size-full"
      @load="handleMapLoad"
      @click="handleMapClick"
      @move="(e) => emit('move', e)"
      @zoom="(e) => emit('zoom', e)"
    >
      <MapControls
        v-if="showControls"
        :position="controlsPosition"
        :show-navigation="true"
        :show-scale="showScale"
        :show-geolocate="showGeolocate"
        :show-fullscreen="showFullscreen"
      />

      <!-- 交互测距临时线与端点 -->
      <VLayerMaplibreRoute
        v-if="measuring && measurePoints.length >= 2"
        id="admin-map-measure-route"
        :coordinates="measurePoints"
        :color="MAP_TONE_HEX.warning"
        :width="3"
        :dash-array="[4, 3]"
        :opacity="0.95"
      />
      <MapMarker v-for="(pt, idx) in measurePoints" :key="`${pt[0]}-${pt[1]}-${idx}`" :coordinates="pt" anchor="center">
        <span
          class="flex size-3.5 items-center justify-center rounded-full border-2 border-background bg-chart-1 text-[9px] font-bold text-primary-foreground shadow-sm"
        >
          {{ idx + 1 }}
        </span>
      </MapMarker>

      <slot></slot>
    </Map>

    <!-- HUD 浮层插槽：响应式适配不同尺寸容器 -->
    <div
      v-if="$slots['hud-top-left']"
      class="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-col gap-2 @[560px]:max-w-sm [&>*]:pointer-events-auto"
    >
      <slot name="hud-top-left"></slot>
    </div>

    <div
      v-if="$slots['hud-top-right']"
      class="pointer-events-none absolute top-3 right-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-2 [&>*]:pointer-events-auto"
    >
      <slot name="hud-top-right"></slot>
    </div>

    <div
      v-if="$slots['hud-bottom-left']"
      class="pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-2 [&>*]:pointer-events-auto"
    >
      <slot name="hud-bottom-left"></slot>
    </div>

    <div
      v-if="$slots['hud-bottom-right']"
      class="pointer-events-none absolute right-3 bottom-12 z-10 flex flex-col items-end gap-2 [&>*]:pointer-events-auto"
    >
      <slot name="hud-bottom-right"></slot>
    </div>

    <!-- 测距结果浮动指示器 -->
    <div
      v-if="measuring"
      class="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-popover/95 px-3 py-1.5 text-xs text-popover-foreground shadow-md backdrop-blur-md"
    >
      <Ruler class="size-3.5 text-chart-1" />
      <span v-if="measurePoints.length < 2" class="text-muted-foreground">
        {{ m.map_measure_hint() }}
      </span>
      <span v-else class="font-medium tabular-nums">
        {{ m.map_measure_total({ km: measureDistanceKm.toFixed(2) }) }}
      </span>
      <Badge v-if="measurePoints.length > 0" variant="secondary">
        {{ measurePoints.length }}
      </Badge>
      <Button v-if="measurePoints.length > 0" type="button" variant="ghost" size="xs" @click="clearMeasure">
        {{ m.map_clear() }}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs" :aria-label="m.map_close_measure()" @click="toggleMeasure">
        <X />
      </Button>
    </div>

    <!-- 首次加载 Skeleton 遮罩 -->
    <div
      v-if="(loading || !isLoaded) && !hasError"
      class="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between bg-muted/40 p-4 backdrop-blur-[1px]"
    >
      <Skeleton class="h-8 w-44 rounded-md" />
      <div class="flex items-end justify-between">
        <Skeleton class="h-14 w-36 rounded-md" />
        <Skeleton class="h-24 w-9 rounded-md" />
      </div>
    </div>

    <!-- 瓦片加载失败优雅降级提示 -->
    <Alert
      v-if="hasError"
      class="absolute inset-x-4 top-1/2 z-20 mx-auto max-w-sm -translate-y-1/2 bg-popover/95 p-4 shadow-lg backdrop-blur-md"
    >
      <AlertTriangle class="text-chart-1" />
      <AlertTitle>{{ m.map_tile_load_failed_title() }}</AlertTitle>
      <AlertDescription class="gap-2">
        <p>{{ m.map_tile_load_failed_desc() }}</p>
        <Button type="button" size="sm" variant="outline" class="w-fit" @click="handleRetry">
          <RefreshCw data-icon="inline-start" />
          {{ m.map_retry() }}
        </Button>
      </AlertDescription>
    </Alert>
  </div>
</template>

<style scoped>
/* 非侵入兼容修复：在不改动 ui/map 的前提下将 MapPopup 的 hsl(var(...)) 覆写为 Tailwind v4 OKLCH token */
.admin-map-canvas :deep(.mapcn-popup .maplibregl-popup-content) {
  padding: 10px 14px;
  border-radius: calc(var(--radius, 0.5rem) + 2px);
  border: 1px solid var(--border);
  background: var(--popover);
  color: var(--popover-foreground);
  box-shadow:
    0 10px 15px -3px rgb(0 0 0 / 0.12),
    0 4px 6px -4px rgb(0 0 0 / 0.08);
}

.admin-map-canvas :deep(.mapcn-popup .maplibregl-popup-close-button) {
  color: var(--muted-foreground);
  top: 4px;
  right: 4px;
  border-radius: 4px;
}

.admin-map-canvas :deep(.mapcn-popup .maplibregl-popup-close-button:hover) {
  color: var(--foreground);
  background: var(--accent);
}

.admin-map-canvas :deep(.mapcn-popup.maplibregl-popup-anchor-bottom .maplibregl-popup-tip) {
  border-top-color: var(--popover);
}

.admin-map-canvas :deep(.mapcn-popup.maplibregl-popup-anchor-top .maplibregl-popup-tip) {
  border-bottom-color: var(--popover);
}

.admin-map-canvas :deep(.mapcn-popup.maplibregl-popup-anchor-left .maplibregl-popup-tip) {
  border-right-color: var(--popover);
}

.admin-map-canvas :deep(.mapcn-popup.maplibregl-popup-anchor-right .maplibregl-popup-tip) {
  border-left-color: var(--popover);
}
</style>
