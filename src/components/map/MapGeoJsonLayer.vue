<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreGeojson } from '@geoql/v-maplibre'
import type { GeoJSONSourceSpecification, LayerSpecification } from 'maplibre-gl'
import { MAP_TONE_HEX } from './geo'
import type { LngLatTuple, MapGeoJsonRenderMode } from './types'

export interface MapGeoJsonLayerProps {
  sourceId?: string
  layerId?: string
  data: GeoJSON.FeatureCollection
  mode?: MapGeoJsonRenderMode
  visible?: boolean
  color?: string
  opacity?: number
  lineWidth?: number
  circleRadius?: number
  heatmapIntensity?: number
  heatmapRadius?: number
  /** 允许高级调用方覆盖/细化底层 MapLibre LayerSpecification 的 paint/layout */
  layerOverride?: Partial<LayerSpecification>
  before?: string
}

const {
  sourceId = undefined,
  layerId = undefined,
  data,
  mode = 'fill',
  visible = true,
  color = MAP_TONE_HEX.primary,
  opacity = 0.32,
  lineWidth = 1.5,
  circleRadius = 6,
  heatmapIntensity = 1.1,
  heatmapRadius = 28,
  layerOverride = undefined,
  before = undefined,
} = defineProps<MapGeoJsonLayerProps>()

const emit = defineEmits<{
  click: [feature: GeoJSON.Feature | null, coordinates: LngLatTuple, rawFeatures: GeoJSON.Feature[]]
}>()

const uid = useId()
const resolvedSourceId = computed(() => sourceId ?? `geojson-source-${uid}`)
const resolvedLayerId = computed(() => layerId ?? `geojson-layer-${uid}`)

const geojsonSource = computed<GeoJSONSourceSpecification>(() => ({
  type: 'geojson',
  data,
}))

const layerSpec = computed<LayerSpecification>(() => {
  const visibility = visible ? ('visible' as const) : ('none' as const)
  const extraLayout = (layerOverride && 'layout' in layerOverride ? layerOverride.layout : undefined) as
    | Record<string, unknown>
    | undefined
  const extraPaint = (layerOverride && 'paint' in layerOverride ? layerOverride.paint : undefined) as
    | Record<string, unknown>
    | undefined

  const mergeSpec = (baseLayout: Record<string, unknown>, basePaint: Record<string, unknown>, type: string) =>
    ({
      id: resolvedLayerId.value,
      type,
      source: resolvedSourceId.value,
      ...layerOverride,
      layout: { ...baseLayout, ...extraLayout },
      paint: { ...basePaint, ...extraPaint },
    }) as LayerSpecification

  if (mode === 'heatmap') {
    return mergeSpec(
      { visibility },
      {
        'heatmap-weight': ['coalesce', ['to-number', ['get', 'metricValue'], 1], 1],
        'heatmap-intensity': heatmapIntensity,
        'heatmap-radius': heatmapRadius,
        'heatmap-opacity': Math.min(1, Math.max(0.25, opacity + 0.45)),
        'heatmap-color': [
          'interpolate',
          ['linear'],
          ['heatmap-density'],
          0,
          'rgba(14,165,233,0)',
          0.25,
          'rgba(56,189,248,0.45)',
          0.5,
          'rgba(14,165,233,0.7)',
          0.75,
          'rgba(245,158,11,0.85)',
          1,
          'rgba(239,68,68,0.95)',
        ],
      },
      'heatmap',
    )
  }

  if (mode === 'line') {
    return mergeSpec(
      { visibility, 'line-cap': 'round', 'line-join': 'round' },
      {
        'line-color': color,
        'line-width': lineWidth,
        'line-opacity': Math.min(1, opacity + 0.5),
      },
      'line',
    )
  }

  if (mode === 'circle') {
    return mergeSpec(
      { visibility },
      {
        'circle-color': color,
        'circle-radius': circleRadius,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.5,
        'circle-opacity': Math.min(1, opacity + 0.55),
      },
      'circle',
    )
  }

  return mergeSpec(
    { visibility },
    {
      'fill-color': color,
      'fill-opacity': opacity,
      'fill-outline-color': color,
    },
    'fill',
  )
})

function handleLayerClick(event: { features: GeoJSON.Feature[]; coordinates: { lng: number; lat: number } }) {
  emit('click', event.features[0] ?? null, [event.coordinates.lng, event.coordinates.lat], event.features)
}
</script>

<template>
  <VLayerMaplibreGeojson
    :source-id="resolvedSourceId"
    :layer-id="resolvedLayerId"
    :source="geojsonSource"
    :layer="layerSpec"
    :before="before"
    @on-click="handleLayerClick"
  />
</template>
