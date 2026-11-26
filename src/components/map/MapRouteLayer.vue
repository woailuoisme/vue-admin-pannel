<script setup lang="ts">
import { computed, useId } from 'vue'
import { VLayerMaplibreRoute } from '@geoql/v-maplibre'
import { Navigation, Truck } from '@lucide/vue'
import { MapMarker } from '@/components/ui/map'
import { cn } from '@/lib/utils'
import { computeRouteDistanceKm, interpolateRoutePosition } from './geo'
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

const props = withDefaults(defineProps<MapRouteLayerProps>(), {
  color: '#0ea5e9',
  activeColor: '#0284c7',
  width: 3.5,
  activeWidth: 5,
  opacity: 0.88,
  visible: true,
  interactive: true,
  active: false,
  showEndpoints: true,
})

const emit = defineEmits<{
  click: [coords: LngLatTuple, distanceKm: number]
}>()

const uid = useId()
const resolvedId = computed(() => props.id ?? `route-${uid}`)
const mutableCoords = computed<LngLatTuple[]>(() => [...props.coordinates])

const resolvedColor = computed(() => (props.active ? props.activeColor : props.color))
const resolvedWidth = computed(() => (props.active ? props.activeWidth : props.width))
const resolvedOpacity = computed(() => (props.active ? 0.96 : props.opacity))

const distanceKm = computed(() => computeRouteDistanceKm(props.coordinates))
const startCoord = computed(() => props.coordinates[0] ?? null)
const endCoord = computed(() =>
  props.coordinates.length > 1 ? (props.coordinates[props.coordinates.length - 1] ?? null) : null,
)
const progressCoord = computed(() => {
  if (props.progress === undefined) return null
  return interpolateRoutePosition(props.coordinates, props.progress)
})

function handleRouteClick(e: { coordinates: { lng: number; lat: number } }) {
  emit('click', [e.coordinates.lng, e.coordinates.lat], distanceKm.value)
}
</script>

<template>
  <template v-if="props.visible && mutableCoords.length >= 2">
    <VLayerMaplibreRoute
      :id="resolvedId"
      :coordinates="mutableCoords"
      :color="resolvedColor"
      :width="resolvedWidth"
      :opacity="resolvedOpacity"
      :dash-array="props.dashArray"
      :interactive="props.interactive"
      @click="handleRouteClick"
    />

    <MapMarker v-if="props.showEndpoints && startCoord" :coordinates="startCoord" anchor="center">
      <div class="flex flex-col items-center gap-0.5">
        <span
          class="flex size-6 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-white shadow-md dark:border-zinc-950"
        >
          <Navigation class="size-3" />
        </span>
        <span
          v-if="props.startLabel"
          class="rounded bg-popover/95 px-1.5 py-0.5 text-[10px] font-medium text-popover-foreground shadow-sm"
        >
          {{ props.startLabel }}
        </span>
      </div>
    </MapMarker>

    <MapMarker
      v-if="progressCoord && props.progress !== undefined && props.progress < 1"
      :coordinates="progressCoord"
      anchor="center"
    >
      <div class="relative flex items-center justify-center">
        <span class="absolute size-8 animate-ping rounded-full bg-sky-500/35" />
        <span
          class="relative flex size-6 items-center justify-center rounded-full border-2 border-white bg-sky-600 text-white shadow-md dark:border-zinc-950"
        >
          <Truck class="size-3" />
        </span>
      </div>
    </MapMarker>

    <MapMarker v-if="props.showEndpoints && endCoord" :coordinates="endCoord" anchor="center">
      <div class="flex flex-col items-center gap-0.5">
        <span
          :class="
            cn(
              'flex size-6 items-center justify-center rounded-full border-2 border-white text-white shadow-md dark:border-zinc-950',
              props.progress === 1 ? 'bg-emerald-600' : 'bg-rose-600',
            )
          "
        >
          <span class="size-2 rounded-full bg-white" />
        </span>
        <span
          v-if="props.endLabel"
          class="rounded bg-popover/95 px-1.5 py-0.5 text-[10px] font-medium text-popover-foreground shadow-sm"
        >
          {{ props.endLabel }}
        </span>
      </div>
    </MapMarker>
  </template>
</template>
