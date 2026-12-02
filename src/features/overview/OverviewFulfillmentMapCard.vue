<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  MAP_TONE_HEX,
  MapClusterLayer,
  MapGeoJsonLayer,
  MapInspectorLayout,
  MapLegendHud,
  MapToolbarHud,
  type MapLayerToggleItem,
  type MapLegendItem,
} from '@/components/map'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { buildDashboardDensityGeoJson, buildDashboardFulfillmentPoints } from './fulfillment-map'

const { t, locale } = useI18n()

const selectedHubId = shallowRef<string | null>('hub-shanghai')
const showHubClusterLayer = shallowRef(true)
const showHeatmapLayer = shallowRef(false)

const fulfillmentPoints = computed(() => {
  void locale.value
  return buildDashboardFulfillmentPoints()
})
const fulfillmentDensityGeoJson = computed(() => {
  void locale.value
  return buildDashboardDensityGeoJson()
})

const mapLayerToggles = computed<MapLayerToggleItem[]>(() => [
  {
    id: 'hubs',
    label: t('overview.fulfillmentHubsLayer'),
    visible: showHubClusterLayer.value,
    color: MAP_TONE_HEX.primary,
    count: fulfillmentPoints.value.length,
  },
  {
    id: 'heat',
    label: t('overview.fulfillmentHeatLayer'),
    visible: showHeatmapLayer.value,
    color: MAP_TONE_HEX.warning,
  },
])

const mapLegendItems = computed<MapLegendItem[]>(() => {
  const counts = {
    success: 0,
    primary: 0,
    warning: 0,
    neutral: 0,
  }
  for (const pt of fulfillmentPoints.value) {
    if (pt.tone === 'success') counts.success += 1
    else if (pt.tone === 'primary') counts.primary += 1
    else if (pt.tone === 'warning') counts.warning += 1
    else if (pt.tone === 'neutral') counts.neutral += 1
  }

  return [
    {
      id: 'success',
      label: t('overview.fulfillmentHubLegendEast'),
      color: MAP_TONE_HEX.success,
      count: t('overview.fulfillmentHubCount', { count: counts.success }),
    },
    {
      id: 'primary',
      label: t('overview.fulfillmentHubLegendNorth'),
      color: MAP_TONE_HEX.primary,
      count: t('overview.fulfillmentHubCount', { count: counts.primary }),
    },
    {
      id: 'warning',
      label: t('overview.fulfillmentHubLegendSouthwest'),
      color: MAP_TONE_HEX.warning,
      count: t('overview.fulfillmentHubCount', { count: counts.warning }),
    },
    {
      id: 'neutral',
      label: t('overview.fulfillmentHubLegendNorthwest'),
      color: MAP_TONE_HEX.neutral,
      count: t('overview.fulfillmentHubCount', { count: counts.neutral }),
    },
  ].filter((item) => {
    const toneCount = counts[item.id as keyof typeof counts] ?? 0
    return toneCount > 0
  })
})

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
      <MapInspectorLayout v-model:selected-id="selectedHubId" :points="fulfillmentPoints" height-class="h-[380px]">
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
          <MapToolbarHud :layers="mapLayerToggles" :fit-targets="fitTargets" @toggle-layer="handleToggleMapLayer" />
        </template>
        <template #hud-bottom-left>
          <MapLegendHud :items="mapLegendItems" :interactive="false" />
        </template>
      </MapInspectorLayout>
    </CardContent>
  </Card>
</template>
