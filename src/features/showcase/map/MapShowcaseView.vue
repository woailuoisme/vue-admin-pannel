<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Compass, Flame, Navigation } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
import { ErrorAlert } from '@/components/feedback'
import {
  MAP_TONE_HEX,
  MapCanvas,
  MapClusterLayer,
  MapGeoJsonLayer,
  MapInspectorLayout,
  MapLegendHud,
  MapLocationCard,
  MapLocationPicker,
  MapRichMarker,
  MapRouteLayer,
  MapToolbarHud,
  computeRouteDistanceKm,
  pointsToGeoJson,
  type LngLatTuple,
  type MapCanvasExpose,
  type MapPickedLocation,
} from '@/components/map'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { createEnumSetter } from '@/lib/reactive'
import { fetchShowcaseMap } from '../api'
import { showcaseKeys } from '../keys'

type MapTabKey = 'inspector' | 'routes' | 'picker'

const DEFAULT_PICKED_LOCATION: MapPickedLocation = {
  lng: 121.608,
  lat: 31.204,
  label: '上海浦东张江集散中心',
  address: '上海市浦东新区博云路 88 号',
}

const activeTab = shallowRef<MapTabKey>('inspector')
const selectedHubId = shallowRef<string | null>('hub-sh')
const showClusters = shallowRef(true)
const showZoneLayer = shallowRef(true)
const useHeatmapMode = shallowRef(false)

const routeCanvasRef = useTemplateRef<MapCanvasExpose>('routeCanvasRef')
const draggableCoord = shallowRef<LngLatTuple>([121.4737, 31.2304])
const pickedLocation = shallowRef<MapPickedLocation | null>({ ...DEFAULT_PICKED_LOCATION })

const {
  data: bundle,
  isPending,
  error,
  refetch,
} = useQuery({
  queryKey: showcaseKeys.map(),
  queryFn: ({ signal }) => fetchShowcaseMap(signal),
})

const hubs = computed(() => bundle.value?.hubs ?? [])
const heatmapGeoJson = computed(() => pointsToGeoJson(hubs.value))
const routes = computed(() => bundle.value?.routes ?? [])
const markerVariants = computed(() => bundle.value?.markerVariants ?? [])
const locationPresets = computed(() => bundle.value?.presets ?? [])
const legendItems = computed(() => bundle.value?.legend ?? [])
const zoneGeoJson = computed<GeoJSON.FeatureCollection | null>(() => bundle.value?.zoneGeoJson ?? null)

const hubCoordinates = computed(() => hubs.value.map((p) => p.coordinates))

const inspectorLayers = computed(() => [
  {
    id: 'cluster',
    label: '枢纽聚合点位',
    visible: showClusters.value,
    color: MAP_TONE_HEX.primary,
    count: hubs.value.length,
  },
  {
    id: 'zone',
    label: '保障区域 / 热力图层',
    visible: showZoneLayer.value,
    color: MAP_TONE_HEX.success,
  },
])

const pickedCoords = computed<LngLatTuple>(() =>
  pickedLocation.value
    ? [pickedLocation.value.lng, pickedLocation.value.lat]
    : [DEFAULT_PICKED_LOCATION.lng, DEFAULT_PICKED_LOCATION.lat],
)

const routeSummaries = computed(() =>
  routes.value.map((seg) => ({
    id: seg.id,
    label: seg.label,
    color: seg.color,
    progress: seg.progress,
    distanceKm: Math.round(computeRouteDistanceKm(seg.coordinates)),
  })),
)

const handleTabChange = createEnumSetter<MapTabKey>(['inspector', 'routes', 'picker'], (val) => {
  activeTab.value = val
})

function handleToggleLayer(id: string, visible: boolean) {
  if (id === 'cluster') showClusters.value = visible
  if (id === 'zone') showZoneLayer.value = visible
}

function handleDragMarker(coords: LngLatTuple) {
  draggableCoord.value = coords
  notify.info(`Pin 坐标已更新: ${coords[0].toFixed(3)}, ${coords[1].toFixed(3)}`)
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="地图可视化 Showcase"
      description="展示 MapLibre 矢量底图、点聚合、GeoJSON 热力/围栏、动态进度轨迹、RichMarker 与坐标拾取器（数据来自 MSW + faker 服务端）"
    />

    <ErrorAlert v-if="error && !isPending" :error="error" @retry="refetch" />

    <Tabs :model-value="activeTab" class="flex flex-col gap-6" @update:model-value="handleTabChange">
      <TabsList class="w-fit flex-wrap">
        <TabsTrigger value="inspector">聚合巡检与热力图层</TabsTrigger>
        <TabsTrigger value="routes">物流轨迹与标注变体</TabsTrigger>
        <TabsTrigger value="picker">坐标拾取与定位卡片</TabsTrigger>
      </TabsList>

      <TabsContent value="inspector">
        <Card v-if="activeTab === 'inspector'">
          <CardHeader class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex flex-col gap-1">
              <CardTitle class="text-base">MapInspectorLayout + Cluster + GeoJSON + HUD</CardTitle>
              <CardDescription>左侧网点列表检索联动飞跃，右上角实时切换底图风格与测距工具</CardDescription>
            </div>
            <Field orientation="horizontal" class="w-auto gap-2">
              <Flame class="text-muted-foreground size-4" />
              <Switch
                id="showcase-map-heat"
                :model-value="useHeatmapMode"
                @update:model-value="useHeatmapMode = Boolean($event)"
              />
              <FieldLabel for="showcase-map-heat" class="cursor-pointer text-sm"> 切换热力/区域图层 </FieldLabel>
            </Field>
          </CardHeader>
          <CardContent>
            <MapInspectorLayout v-model:selected-id="selectedHubId" :points="hubs" height-class="h-[460px]">
              <template #layers="{ points }">
                <MapGeoJsonLayer
                  v-if="zoneGeoJson && showZoneLayer && !useHeatmapMode"
                  :data="zoneGeoJson"
                  mode="fill"
                  :opacity="0.28"
                />
                <MapGeoJsonLayer
                  v-if="showZoneLayer && useHeatmapMode"
                  :data="heatmapGeoJson"
                  mode="heatmap"
                  :heatmap-radius="42"
                />
                <MapClusterLayer
                  v-if="showClusters"
                  :points="points"
                  :cluster-thresholds="[2, 4]"
                  @point-click="(pt) => pt && (selectedHubId = pt.id)"
                />
              </template>

              <template #hud-top-right>
                <MapToolbarHud
                  :layers="inspectorLayers"
                  :fit-targets="hubCoordinates"
                  @toggle-layer="handleToggleLayer"
                />
              </template>

              <template #hud-bottom-left>
                <MapLegendHud :items="legendItems" />
              </template>
            </MapInspectorLayout>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="routes">
        <div v-if="activeTab === 'routes'" class="flex flex-col gap-4">
          <Card>
            <CardHeader class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div class="flex flex-col gap-1">
                <CardTitle class="text-base">MapRouteLayer + 4 种 MapRichMarker 标注形态</CardTitle>
                <CardDescription>支持分段渐变轨迹、运输实时进度节点及可拖拽标点回调</CardDescription>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="routeCanvasRef?.flyTo([121.4737, 31.2304], 10)"
                >
                  <Navigation data-icon="inline-start" />
                  定位上海中心
                </Button>
                <Button type="button" variant="outline" size="sm" @click="routeCanvasRef?.fitPoints(hubCoordinates)">
                  <Compass data-icon="inline-start" />
                  自适应全览
                </Button>
              </div>
            </CardHeader>
            <CardContent class="flex flex-col gap-4">
              <MapCanvas
                ref="routeCanvasRef"
                :center="[113.5, 31.5]"
                :zoom="4.2"
                :fit-coordinates="hubCoordinates"
                height-class="h-[440px]"
              >
                <MapRouteLayer
                  v-for="seg in routes"
                  :key="seg.id"
                  :coordinates="seg.coordinates"
                  :color="seg.color"
                  :dash-array="seg.dashArray"
                  :progress="seg.progress"
                  :active="seg.active"
                  :start-label="seg.startLabel"
                  :end-label="seg.endLabel"
                />
                <MapRichMarker
                  v-for="mk in markerVariants"
                  :key="mk.id"
                  :coordinates="mk.draggable ? draggableCoord : mk.coordinates"
                  :variant="mk.variant"
                  :tone="mk.tone"
                  :title="mk.title"
                  :subtitle="mk.subtitle"
                  :badge="mk.badge"
                  :draggable="mk.draggable"
                  @dragend="handleDragMarker"
                />
              </MapCanvas>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  v-for="route in routeSummaries"
                  :key="route.id"
                  class="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2 text-xs"
                >
                  <div class="flex items-center gap-2">
                    <span class="size-2.5 rounded-full" :style="{ backgroundColor: route.color }" />
                    <span class="font-medium">{{ route.label }}</span>
                  </div>
                  <Badge variant="secondary" class="tabular-nums">
                    约 {{ route.distanceKm }} km · 进度 {{ Math.round((route.progress ?? 0) * 100) }}%
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="picker">
        <div v-if="activeTab === 'picker'" class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <Card class="lg:col-span-7">
            <CardHeader>
              <CardTitle class="text-base">MapLocationPicker 坐标拾取器</CardTitle>
              <CardDescription>支持预设网点检索快速跳转、点击地图精确定位、复制或重置坐标</CardDescription>
            </CardHeader>
            <CardContent>
              <MapLocationPicker v-model="pickedLocation" :presets="locationPresets" height-class="h-[340px]" />
            </CardContent>
          </Card>

          <div class="flex flex-col gap-4 lg:col-span-5">
            <MapLocationCard
              :title="pickedLocation?.label || '当前选定坐标点'"
              subtitle="当前选定坐标点"
              :address="pickedLocation?.address || '点击左侧地图任意位置选取坐标'"
              :coordinates="pickedCoords"
              badge="实时同步"
              tone="primary"
              height-class="h-[210px]"
            />

            <Card>
              <CardHeader class="pb-2">
                <CardTitle class="text-sm">实时状态快照</CardTitle>
              </CardHeader>
              <CardContent>
                <pre class="bg-muted/60 overflow-auto rounded-md border p-3 font-mono text-xs">{{
                  JSON.stringify(pickedLocation, null, 2)
                }}</pre>
              </CardContent>
            </Card>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  </div>
</template>
