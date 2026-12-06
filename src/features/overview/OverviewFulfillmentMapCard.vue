<script setup lang="ts">
import { computed, shallowRef } from 'vue'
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
import { m } from '@/paraglide/messages'

const selectedHubId = shallowRef<string | null>('hub-shanghai')
const showHubClusterLayer = shallowRef(true)
const showHeatmapLayer = shallowRef(false)

const fulfillmentPoints = computed(() => buildDashboardFulfillmentPoints())
const fulfillmentDensityGeoJson = computed(() => buildDashboardDensityGeoJson())

const mapLayerToggles = computed<MapLayerToggleItem[]>(() => [
  {
    id: 'hubs',
    label: m.overview_fulfillment_hubs_layer(),
    visible: showHubClusterLayer.value,
    color: MAP_TONE_HEX.primary,
    count: fulfillmentPoints.value.length,
  },
  {
    id: 'heat',
    label: m.overview_fulfillment_heat_layer(),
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
      label: m.overview_fulfillment_hub_legend_east(),
      color: MAP_TONE_HEX.success,
      count: m.overview_fulfillment_hub_count({ count: counts.success }),
    },
    {
      id: 'primary',
      label: m.overview_fulfillment_hub_legend_north(),
      color: MAP_TONE_HEX.primary,
      count: m.overview_fulfillment_hub_count({ count: counts.primary }),
    },
    {
      id: 'warning',
      label: m.overview_fulfillment_hub_legend_southwest(),
      color: MAP_TONE_HEX.warning,
      count: m.overview_fulfillment_hub_count({ count: counts.warning }),
    },
    {
      id: 'neutral',
      label: m.overview_fulfillment_hub_legend_northwest(),
      color: MAP_TONE_HEX.neutral,
      count: m.overview_fulfillment_hub_count({ count: counts.neutral }),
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
      <CardTitle>{{ m.overview_fulfillment_map_title() }}</CardTitle>
      <CardDescription>{{ m.overview_fulfillment_map_desc() }}</CardDescription>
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
