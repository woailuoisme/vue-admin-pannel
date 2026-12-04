<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreCluster } from '@geoql/v-maplibre'
import type { DataDrivenPropertyValueSpecification, GeoJSONSourceSpecification } from 'maplibre-gl'
import { MAP_CLUSTER_COLORS, MAP_CONTRAST_LIGHT_HEX, MAP_TONE_HEX, pointsToGeoJson } from './geo'
import type { LngLatTuple, MapPointFeature } from './types'
import { tryUseMapContext } from './useMapContext'

export interface MapClusterLayerProps {
  sourceId?: string
  baseLayerId?: string
  points?: readonly MapPointFeature[]
  source?: GeoJSONSourceSpecification
  visible?: boolean
  clusterRadius?: number
  clusterMaxZoom?: number
  clusterColors?: [string, string, string]
  clusterRadii?: [number, number, number]
  clusterThresholds?: [number, number]
  pointColor?: DataDrivenPropertyValueSpecification<string>
  pointRadius?: number
  autoZoomCluster?: boolean
}

const {
  sourceId = undefined,
  baseLayerId = undefined,
  points = [],
  source = undefined,
  visible = true,
  clusterRadius = 48,
  clusterMaxZoom = 13,
  clusterColors = MAP_CLUSTER_COLORS,
  clusterRadii = [18, 24, 30],
  clusterThresholds = [10, 50],
  pointColor = undefined,
  pointRadius = 7,
  autoZoomCluster = true,
} = defineProps<MapClusterLayerProps>()

const emit = defineEmits<{
  'point-click': [point: MapPointFeature | null, coordinates: LngLatTuple, rawFeature: GeoJSON.Feature]
  'cluster-click': [coordinates: LngLatTuple, pointCount: number, rawFeatures: GeoJSON.Feature[]]
}>()

const mapContext = tryUseMapContext()
const uid = useId()
const resolvedSourceId = computed(() => sourceId ?? `cluster-source-${uid}`)
const resolvedBaseLayerId = computed(() => baseLayerId ?? `cluster-layer-${uid}`)

const resolvedSource = computed<GeoJSONSourceSpecification>(() => {
  if (source) return source
  return {
    type: 'geojson',
    data: pointsToGeoJson(points),
    cluster: true,
    clusterRadius,
    clusterMaxZoom,
  }
})

const resolvedPointColor = computed<DataDrivenPropertyValueSpecification<string>>(
  () => pointColor ?? ['coalesce', ['get', 'toneColor'], MAP_TONE_HEX.primary],
)

async function handleClusterClick(event: { features: GeoJSON.Feature[]; coordinates: { lng: number; lat: number } }) {
  const coords: LngLatTuple = [event.coordinates.lng, event.coordinates.lat]
  const firstFeature = event.features[0]
  const count = Number(firstFeature?.properties?.point_count ?? event.features.length)
  const clusterId = Number(firstFeature?.properties?.cluster_id)

  if (autoZoomCluster && mapContext) {
    const map = mapContext.map.value
    const mapSource = map?.getSource(resolvedSourceId.value) as
      | { getClusterExpansionZoom?: (id: number) => Promise<number> }
      | undefined

    if (mapSource && typeof mapSource.getClusterExpansionZoom === 'function' && Number.isFinite(clusterId)) {
      try {
        const nextZoom = await mapSource.getClusterExpansionZoom(clusterId)
        mapContext.flyTo(coords, { zoom: nextZoom, duration: 500 })
      } catch {
        mapContext.flyTo(coords, { zoom: (map?.getZoom() ?? 4) + 2, duration: 500 })
      }
    } else if (map) {
      mapContext.flyTo(coords, { zoom: Math.min(map.getZoom() + 2, 16), duration: 500 })
    }
  }

  emit('cluster-click', coords, count, event.features)
}

function handlePointClick(event: { features: GeoJSON.Feature[]; coordinates: { lng: number; lat: number } }) {
  const raw = event.features[0]
  if (!raw) return
  const coords: LngLatTuple = [event.coordinates.lng, event.coordinates.lat]
  const featureId = String(raw.properties?.id ?? raw.id ?? '')
  const matched = points.find((pt) => pt.id === featureId) ?? null
  emit('point-click', matched, coords, raw)
}
</script>

<template>
  <VLayerMaplibreCluster
    :source-id="resolvedSourceId"
    :base-layer-id="resolvedBaseLayerId"
    :source="resolvedSource"
    :visibility="visible"
    :cluster-paint="{
      colors: clusterColors,
      radii: clusterRadii,
      breakpoints: clusterThresholds,
    }"
    :unclustered-paint="{
      color: resolvedPointColor,
      radius: pointRadius,
    }"
    :text-paint="{
      color: MAP_CONTRAST_LIGHT_HEX,
      size: 12,
    }"
    @cluster-click="handleClusterClick"
    @point-click="handlePointClick"
  />
</template>
