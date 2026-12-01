<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef } from 'vue'
import { List, Map as MapIcon, MapPin, Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { formatLngLat, MAP_TONE_CLASSES } from './geo'
import MapCanvas from './MapCanvas.vue'
import MapRichMarker from './MapRichMarker.vue'
import type { LngLatTuple, MapCanvasExpose, MapInspectorMode, MapPointFeature } from './types'

export interface MapInspectorLayoutProps {
  points: readonly MapPointFeature[]
  selectedId?: string | null
  center?: LngLatTuple
  zoom?: number
  heightClass?: string
  searchable?: boolean
  searchPlaceholder?: string
  defaultMobileView?: Exclude<MapInspectorMode, 'split'>
  /** 默认自动渲染点标注；当调用方在 #layers 自定义聚类/轨迹时可关闭 */
  renderDefaultMarkers?: boolean
  class?: string
}

const {
  points,
  selectedId = null,
  center = [112.0, 33.5],
  zoom = 4,
  heightClass = 'h-[440px]',
  searchable = true,
  searchPlaceholder = undefined,
  defaultMobileView = 'map',
  renderDefaultMarkers = true,
  class: className = undefined,
} = defineProps<MapInspectorLayoutProps>()

const emit = defineEmits<{
  'update:selectedId': [id: string | null]
  select: [point: MapPointFeature]
}>()

const { t } = useI18n()
const canvasRef = useTemplateRef<MapCanvasExpose>('canvasRef')
const keyword = shallowRef('')
const mobileView = shallowRef<'map' | 'list'>(defaultMobileView)

const filteredPoints = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return points
  return points.filter(
    (pt) =>
      pt.title.toLowerCase().includes(q) ||
      (pt.subtitle?.toLowerCase().includes(q) ?? false) ||
      (pt.category?.toLowerCase().includes(q) ?? false) ||
      (pt.address?.toLowerCase().includes(q) ?? false),
  )
})

const fitCoords = computed(() => points.map((pt) => pt.coordinates))

function selectPoint(point: MapPointFeature) {
  emit('update:selectedId', point.id)
  emit('select', point)
  canvasRef.value?.flyTo(point.coordinates, 9)
  mobileView.value = 'map'
}

let resizeTimer: ReturnType<typeof setTimeout> | null = null

function clearResizeTimer() {
  if (resizeTimer !== null) {
    clearTimeout(resizeTimer)
    resizeTimer = null
  }
}

onScopeDispose(clearResizeTimer)

function onMobileViewChange(val: unknown) {
  if (val === 'map' || val === 'list') {
    mobileView.value = val
    if (val === 'map') {
      clearResizeTimer()
      resizeTimer = setTimeout(() => {
        canvasRef.value?.resize()
        resizeTimer = null
      }, 50)
    }
  }
}

defineExpose({
  fitAll: () => canvasRef.value?.fitPoints(fitCoords.value),
  flyTo: (coords: LngLatTuple, targetZoom?: number) => canvasRef.value?.flyTo(coords, targetZoom),
})
</script>

<template>
  <div :class="cn('@container flex flex-col gap-3', className)" data-slot="map-inspector-layout">
    <!-- 窄容器顶部视图切换栏 -->
    <div class="flex items-center justify-between gap-2 @[760px]:hidden">
      <span class="text-xs font-medium text-muted-foreground">
        {{ t('map.totalPoints', { count: filteredPoints.length }) }}
      </span>
      <ToggleGroup
        :model-value="mobileView"
        type="single"
        variant="outline"
        size="sm"
        @update:model-value="onMobileViewChange"
      >
        <ToggleGroupItem value="map">
          <MapIcon data-icon="inline-start" />
          <span>{{ t('map.mapView') }}</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="list">
          <List data-icon="inline-start" />
          <span>{{ t('map.listView') }}</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <!-- 主从网格：宽容器左右双栏，窄容器单栏按需切换 -->
    <div class="grid grid-cols-1 gap-3 @[760px]:grid-cols-12">
      <!-- 左侧列表栏 -->
      <div
        :class="
          cn(
            'flex flex-col gap-2 rounded-lg border bg-card p-3 @[760px]:col-span-4 @[760px]:flex',
            mobileView === 'list' ? 'flex' : 'hidden',
            heightClass,
          )
        "
      >
        <div v-if="searchable" class="flex items-center gap-2">
          <InputGroup class="h-8">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              v-model="keyword"
              :placeholder="searchPlaceholder ?? t('map.searchPointsPlaceholder')"
              class="h-8 text-xs"
            />
          </InputGroup>
          <Badge variant="secondary" class="shrink-0 tabular-nums">
            {{ filteredPoints.length }}
          </Badge>
        </div>

        <ScrollArea class="min-h-0 flex-1 pr-2">
          <div class="flex flex-col gap-1.5">
            <button
              v-for="pt in filteredPoints"
              :key="pt.id"
              type="button"
              :class="
                cn(
                  'flex w-full cursor-pointer flex-col items-stretch justify-start gap-1 rounded-md border p-2.5 text-left font-normal transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selectedId === pt.id && 'border-primary bg-primary/5 ring-1 ring-primary/30',
                )
              "
              @click="selectPoint(pt)"
            >
              <slot name="list-item" :point="pt" :selected="selectedId === pt.id">
                <span class="flex items-center justify-between gap-2">
                  <span class="flex min-w-0 items-center gap-2">
                    <span
                      :class="
                        cn(
                          'size-2 shrink-0 rounded-full',
                          MAP_TONE_CLASSES[pt.tone ?? 'primary'].softBg,
                        )
                      "
                    />
                    <span class="truncate text-sm font-medium">{{ pt.title }}</span>
                  </span>
                  <Badge v-if="pt.badge" variant="outline" class="shrink-0 text-[10px]">
                    {{ pt.badge }}
                  </Badge>
                </span>

                <span
                  v-if="pt.subtitle || pt.address"
                  class="truncate text-xs text-muted-foreground"
                >
                  {{ pt.subtitle ?? pt.address }}
                </span>

                <span class="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span class="font-mono tabular-nums">{{ formatLngLat(pt.coordinates, 2) }}</span>
                  <span
                    v-if="pt.metricValue !== undefined"
                    class="font-semibold text-foreground tabular-nums"
                  >
                    {{ pt.metricValue }} {{ pt.metricLabel }}
                  </span>
                </span>
              </slot>
            </button>

            <Empty v-if="filteredPoints.length === 0" class="border-0 py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MapPin />
                </EmptyMedia>
                <EmptyTitle class="text-xs font-normal text-muted-foreground">
                  {{ t('map.emptyPoints') }}
                </EmptyTitle>
              </EmptyHeader>
            </Empty>
          </div>
        </ScrollArea>
      </div>

      <!-- 右侧画布区 -->
      <div
        :class="cn('@[760px]:col-span-8 @[760px]:block', mobileView === 'map' ? 'block' : 'hidden')"
      >
        <MapCanvas
          ref="canvasRef"
          :center="center"
          :zoom="zoom"
          :fit-coordinates="fitCoords"
          :height-class="heightClass"
        >
          <template v-if="renderDefaultMarkers">
            <MapRichMarker
              v-for="pt in filteredPoints"
              :id="pt.id"
              :key="pt.id"
              :coordinates="pt.coordinates"
              :title="pt.title"
              :subtitle="pt.subtitle"
              :address="pt.address"
              :badge="pt.badge"
              :metric-label="pt.metricLabel"
              :metric-value="pt.metricValue"
              :tone="pt.tone"
              :selected="selectedId === pt.id"
              :variant="selectedId === pt.id ? 'pin' : 'badge'"
              @click="selectPoint(pt)"
            />
          </template>

          <slot
            name="layers"
            :points="filteredPoints"
            :selected-id="selectedId"
            :select-point="selectPoint"
          ></slot>

          <template #hud-top-left>
            <slot name="hud-top-left" :fit-targets="fitCoords"></slot>
          </template>
          <template #hud-top-right>
            <slot name="hud-top-right" :fit-targets="fitCoords"></slot>
          </template>
          <template #hud-bottom-left>
            <slot name="hud-bottom-left"></slot>
          </template>
        </MapCanvas>
      </div>
    </div>
  </div>
</template>
