<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  MapClusterLayer,
  MapGeoJsonLayer,
  MapInspectorLayout,
  MapLegendHud,
  MapToolbarHud,
  type MapLayerToggleItem,
  type MapLegendItem,
} from '@/components/map'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  buildDashboardDensityGeoJson,
  buildDashboardFulfillmentPoints,
} from '@/features/orders/logistics-geo'

const { t } = useI18n()

const selectedHubId = shallowRef<string | null>('hub-shanghai')
const showHubClusterLayer = shallowRef(true)
const showHeatmapLayer = shallowRef(false)

const fulfillmentPoints = computed(() => buildDashboardFulfillmentPoints())
const fulfillmentDensityGeoJson = computed(() => buildDashboardDensityGeoJson())

const mapLayerToggles = computed<MapLayerToggleItem[]>(() => [
  {
    id: 'hubs',
    label: t('overview.fulfillmentHubsLayer'),
    visible: showHubClusterLayer.value,
    color: '#0ea5e9',
    count: fulfillmentPoints.value.length,
  },
  {
    id: 'heat',
    label: t('overview.fulfillmentHeatLayer'),
    visible: showHeatmapLayer.value,
    color: '#f59e0b',
  },
])

const mapLegendItems = computed<MapLegendItem[]>(() => [
  { id: 'success', label: '华东 / 华南核心枢纽', color: '#10b981', count: '2 枢纽' },
  { id: 'primary', label: '华北 / 华中干线枢纽', color: '#0ea5e9', count: '2 枢纽' },
  { id: 'warning', label: '西南 / 西北区域仓', color: '#f59e0b', count: '2 枢纽' },
])

function handleToggleMapLayer(id: string, visible: boolean) {
  if (id === 'hubs') showHubClusterLayer.value = visible
  if (id === 'heat') showHeatmapLayer.value = visible
}
</script>

<template>
  <Card>
    <CardHeader class="flex flex-col gap-1">
      <CardTitle>{{ t('overview.fulfillmentMapTitle') }}</CardTitle>
      <CardDescription>{{ t('overview.fulfillmentMapDesc') }}</CardDescription>
    </CardHeader>
    <CardContent>
      <MapInspectorLayout
        v-model:selected-id="selectedHubId"
        :points="fulfillmentPoints"
        height-class="h-[380px]"
      >
        <template #layers="{ points }">
          <MapGeoJsonLayer
            v-if="showHeatmapLayer"
            :data="fulfillmentDensityGeoJson"
            mode="heatmap"
            :heatmap-radius="40"
          />
          <MapClusterLayer
            v-if="showHubClusterLayer"
            :points="points"
            :cluster-thresholds="[2, 4]"
            @point-click="(pt) => pt && (selectedHubId = pt.id)"
          />
        </template>
        <template #hud-top-right="{ fitTargets }">
          <MapToolbarHud
            :layers="mapLayerToggles"
            :fit-targets="fitTargets"
            @toggle-layer="handleToggleMapLayer"
          />
        </template>
        <template #hud-bottom-left>
          <MapLegendHud :items="mapLegendItems" :interactive="false" />
        </template>
      </MapInspectorLayout>
    </CardContent>
  </Card>
</template>
