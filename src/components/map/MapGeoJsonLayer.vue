<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreGeojson } from '@geoql/v-maplibre'
import type { GeoJSONSourceSpecification, LayerSpecification } from 'maplibre-gl'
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

const props = withDefaults(defineProps<MapGeoJsonLayerProps>(), {
  mode: 'fill',
  visible: true,
  color: '#0ea5e9',
  opacity: 0.32,
  lineWidth: 1.5,
  circleRadius: 6,
  heatmapIntensity: 1.1,
  heatmapRadius: 28,
})

const emit = defineEmits<{
  click: [feature: GeoJSON.Feature | null, coordinates: LngLatTuple, rawFeatures: GeoJSON.Feature[]]
}>()

const uid = useId()
const resolvedSourceId = computed(() => props.sourceId ?? `geojson-source-${uid}`)
const resolvedLayerId = computed(() => props.layerId ?? `geojson-layer-${uid}`)

const geojsonSource = computed<GeoJSONSourceSpecification>(() => ({
  type: 'geojson',
  data: props.data,
}))

const layerSpec = computed<LayerSpecification>(() => {
  const visibility = props.visible ? ('visible' as const) : ('none' as const)

  if (props.mode === 'heatmap') {
    return {
      id: resolvedLayerId.value,
      type: 'heatmap',
      source: resolvedSourceId.value,
      layout: { visibility },
      paint: {
        'heatmap-weight': ['coalesce', ['to-number', ['get', 'metricValue'], 1], 1],
        'heatmap-intensity': props.heatmapIntensity,
        'heatmap-radius': props.heatmapRadius,
        'heatmap-opacity': Math.min(1, Math.max(0.25, props.opacity + 0.45)),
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
      ...props.layerOverride,
    } as LayerSpecification
  }

  if (props.mode === 'line') {
    return {
      id: resolvedLayerId.value,
      type: 'line',
      source: resolvedSourceId.value,
      layout: { visibility, 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': props.color,
        'line-width': props.lineWidth,
        'line-opacity': Math.min(1, props.opacity + 0.5),
      },
      ...props.layerOverride,
    } as LayerSpecification
  }

  if (props.mode === 'circle') {
    return {
      id: resolvedLayerId.value,
      type: 'circle',
      source: resolvedSourceId.value,
      layout: { visibility },
      paint: {
        'circle-color': props.color,
        'circle-radius': props.circleRadius,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.5,
        'circle-opacity': Math.min(1, props.opacity + 0.55),
      },
      ...props.layerOverride,
    } as LayerSpecification
  }

  return {
    id: resolvedLayerId.value,
    type: 'fill',
    source: resolvedSourceId.value,
    layout: { visibility },
    paint: {
      'fill-color': props.color,
      'fill-opacity': props.opacity,
      'fill-outline-color': props.color,
    },
    ...props.layerOverride,
  } as LayerSpecification
})

function handleLayerClick(event: {
  features: GeoJSON.Feature[]
  coordinates: { lng: number; lat: number }
}) {
  emit(
    'click',
    event.features[0] ?? null,
    [event.coordinates.lng, event.coordinates.lat],
    event.features,
  )
}
</script>

<template>
  <VLayerMaplibreGeojson
    :source-id="resolvedSourceId"
    :layer-id="resolvedLayerId"
    :source="geojsonSource"
    :layer="layerSpec"
    :before="props.before"
    @on-click="handleLayerClick"
  />
</template>
