<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreRoute } from '@geoql/v-maplibre'
import { Navigation, Truck } from '@lucide/vue'
import { MapMarker } from '@/components/ui/map'
import { cn } from 'cn'
import { computeRouteDistanceKm, interpolateRoutePosition, MAP_ROUTE_ACTIVE_HEX, MAP_TONE_HEX } from './geo'
import type { LngLatTuple } from './types'

export interface MapRouteLayerProps {
  id?: string
  coordinates: readonly LngLatTuple[]
  color?: string
  activeColor?: string
  width?: number
  activeWidth?: number
  opacity?: number
  dashArray?: number[]
  visible?: boolean
  interactive?: boolean
  active?: boolean
  /** 完成比例（0..1），设置后沿线绘制动态脉冲运输节点 */
  progress?: number
  showEndpoints?: boolean
  startLabel?: string
  endLabel?: string
}

const {
  id = undefined,
  coordinates,
  color = MAP_TONE_HEX.primary,
  activeColor = MAP_ROUTE_ACTIVE_HEX,
  width = 3.5,
  activeWidth = 5,
  opacity = 0.88,
  dashArray = undefined,
  visible = true,
  interactive = true,
  active = false,
  progress = undefined,
  showEndpoints = true,
  startLabel = undefined,
  endLabel = undefined,
} = defineProps<MapRouteLayerProps>()

const emit = defineEmits<{
  click: [coords: LngLatTuple, distanceKm: number]
}>()

const uid = useId()
const resolvedId = computed(() => id ?? `route-${uid}`)
const mutableCoords = computed<LngLatTuple[]>(() => [...coordinates])

const resolvedColor = computed(() => (active ? activeColor : color))
const resolvedWidth = computed(() => (active ? activeWidth : width))
const resolvedOpacity = computed(() => (active ? 0.96 : opacity))

const distanceKm = computed(() => computeRouteDistanceKm(coordinates))
const startCoord = computed(() => coordinates[0] ?? null)
const endCoord = computed(() => (coordinates.length > 1 ? (coordinates[coordinates.length - 1] ?? null) : null))
const progressCoord = computed(() => {
  if (progress === undefined) return null
  return interpolateRoutePosition(coordinates, progress)
})

function handleRouteClick(e: { coordinates: { lng: number; lat: number } }) {
  emit('click', [e.coordinates.lng, e.coordinates.lat], distanceKm.value)
}
</script>

<template>
  <template v-if="visible && mutableCoords.length >= 2">
    <VLayerMaplibreRoute
      :id="resolvedId"
      :coordinates="mutableCoords"
      :color="resolvedColor"
      :width="resolvedWidth"
      :opacity="resolvedOpacity"
      :dash-array="dashArray"
      :interactive="interactive"
      @click="handleRouteClick"
    />

    <MapMarker v-if="showEndpoints && startCoord" :coordinates="startCoord" anchor="center">
      <div class="flex flex-col items-center gap-0.5">
        <span
          class="flex size-6 items-center justify-center rounded-full border-2 border-background bg-chart-2 text-primary-foreground shadow-md"
        >
          <Navigation class="size-3" />
        </span>
        <span
          v-if="startLabel"
          class="rounded bg-popover/95 px-1.5 py-0.5 text-[10px] font-medium text-popover-foreground shadow-sm"
        >
          {{ startLabel }}
        </span>
      </div>
    </MapMarker>

    <MapMarker
      v-if="progressCoord && progress !== undefined && progress < 1"
      :coordinates="progressCoord"
      anchor="center"
    >
      <div class="relative flex items-center justify-center">
        <span class="absolute size-8 animate-ping rounded-full bg-primary/35" />
        <span
          class="relative flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-md"
        >
          <Truck class="size-3" />
        </span>
      </div>
    </MapMarker>

    <MapMarker v-if="showEndpoints && endCoord" :coordinates="endCoord" anchor="center">
      <div class="flex flex-col items-center gap-0.5">
        <span
          :class="
            cn(
              'flex size-6 items-center justify-center rounded-full border-2 border-background text-primary-foreground shadow-md',
              progress === 1 ? 'bg-chart-2' : 'bg-destructive',
            )
          "
        >
          <span class="size-2 rounded-full bg-background" />
        </span>
        <span
          v-if="endLabel"
          class="rounded bg-popover/95 px-1.5 py-0.5 text-[10px] font-medium text-popover-foreground shadow-sm"
        >
          {{ endLabel }}
        </span>
      </div>
    </MapMarker>
  </template>
</template>
