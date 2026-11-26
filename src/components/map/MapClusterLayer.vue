<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreCluster } from '@geoql/v-maplibre'
import type { DataDrivenPropertyValueSpecification, GeoJSONSourceSpecification } from 'maplibre-gl'
import { pointsToGeoJson } from './geo'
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

const props = withDefaults(defineProps<MapClusterLayerProps>(), {
  points: () => [],
  visible: true,
  clusterRadius: 48,
  clusterMaxZoom: 13,
  clusterColors: () => ['#38bdf8', '#0284c7', '#0369a1'],
  clusterRadii: () => [18, 24, 30],
  clusterThresholds: () => [10, 50],
  pointRadius: 7,
  autoZoomCluster: true,
})

const emit = defineEmits<{
  'point-click': [
    point: MapPointFeature | null,
    coordinates: LngLatTuple,
    rawFeature: GeoJSON.Feature,
  ]
  'cluster-click': [coordinates: LngLatTuple, pointCount: number, rawFeatures: GeoJSON.Feature[]]
}>()

const mapContext = tryUseMapContext()
const uid = useId()
const resolvedSourceId = computed(() => props.sourceId ?? `cluster-source-${uid}`)
const resolvedBaseLayerId = computed(() => props.baseLayerId ?? `cluster-layer-${uid}`)

const resolvedSource = computed<GeoJSONSourceSpecification>(() => {
  if (props.source) return props.source
  return {
    type: 'geojson',
    data: pointsToGeoJson(props.points),
    cluster: true,
    clusterRadius: props.clusterRadius,
    clusterMaxZoom: props.clusterMaxZoom,
  }
})

const resolvedPointColor = computed<DataDrivenPropertyValueSpecification<string>>(
  () => props.pointColor ?? ['coalesce', ['get', 'toneColor'], '#0ea5e9'],
)

async function handleClusterClick(event: {
  features: GeoJSON.Feature[]
  coordinates: { lng: number; lat: number }
}) {
  const coords: LngLatTuple = [event.coordinates.lng, event.coordinates.lat]
  const firstFeature = event.features[0]
  const count = Number(firstFeature?.properties?.point_count ?? event.features.length)
  const clusterId = Number(firstFeature?.properties?.cluster_id)

  if (props.autoZoomCluster && mapContext) {
    const map = mapContext.map.value
    const source = map?.getSource(resolvedSourceId.value) as
      | { getClusterExpansionZoom?: (id: number) => Promise<number> }
      | undefined

    if (
      source &&
      typeof source.getClusterExpansionZoom === 'function' &&
      Number.isFinite(clusterId)
    ) {
      try {
        const nextZoom = await source.getClusterExpansionZoom(clusterId)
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

function handlePointClick(event: {
  features: GeoJSON.Feature[]
  coordinates: { lng: number; lat: number }
}) {
  const raw = event.features[0]
  if (!raw) return
  const coords: LngLatTuple = [event.coordinates.lng, event.coordinates.lat]
  const featureId = String(raw.properties?.id ?? raw.id ?? '')
  const matched = props.points.find((pt) => pt.id === featureId) ?? null
  emit('point-click', matched, coords, raw)
}
</script>

<template>
  <VLayerMaplibreCluster
    :source-id="resolvedSourceId"
    :base-layer-id="resolvedBaseLayerId"
    :source="resolvedSource"
    :visibility="props.visible"
    :cluster-paint="{
      colors: props.clusterColors,
      radii: props.clusterRadii,
      breakpoints: props.clusterThresholds,
    }"
    :unclustered-paint="{
      color: resolvedPointColor,
      radius: props.pointRadius,
    }"
    :text-paint="{
      color: '#ffffff',
      size: 12,
    }"
    @cluster-click="handleClusterClick"
    @point-click="handlePointClick"
  />
</template>
