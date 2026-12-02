import { inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter, type Ref, type ShallowRef } from 'vue'
import type { Map as MaplibreMap } from 'maplibre-gl'
import { computeLngLatBounds } from './geo'
import type { LngLatTuple, MapThemePreset } from './types'

export interface MapFlyToOptions {
  zoom?: number
  duration?: number
  pitch?: number
  bearing?: number
}

export interface MapFitOptions {
  padding?: number
  maxZoom?: number
  duration?: number
}

export interface MapContextValue {
  map: Readonly<ShallowRef<MaplibreMap | null>>
  isLoaded: Readonly<ShallowRef<boolean>>
  hasError: Readonly<ShallowRef<boolean>>
  activePreset: Readonly<Ref<MapThemePreset>>
  activePopupId: Readonly<Ref<string | null>>
  measuring: Readonly<ShallowRef<boolean>>
  measurePoints: Readonly<ShallowRef<LngLatTuple[]>>
  flyTo: (coords: LngLatTuple, options?: MapFlyToOptions) => void
  fitPoints: (points: readonly LngLatTuple[], options?: MapFitOptions) => void
  zoomBy: (delta: number) => void
  resetNorth: () => void
  resize: () => void
  setPreset: (preset: MapThemePreset) => void
  setActivePopup: (id: string | null) => void
  toggleMeasure: () => void
  clearMeasure: () => void
}

export const MAP_CONTEXT_KEY: InjectionKey<MapContextValue> = Symbol('admin-map-context')

export function provideMapContext(ctx: MapContextValue): void {
  provide(MAP_CONTEXT_KEY, ctx)
}

export function tryUseMapContext(): MapContextValue | null {
  return inject(MAP_CONTEXT_KEY, null)
}

export function useMapContext(): MapContextValue {
  const ctx = inject(MAP_CONTEXT_KEY, null)
  if (!ctx) {
    throw new Error('useMapContext() must be used inside a <MapCanvas> component.')
  }
  return ctx
}

/** 构造基于 MapLibre 实例的通用相机与尺寸控制命令 */
export function createMapCommands(mapRef: ShallowRef<MaplibreMap | null>, defaultZoom: MaybeRefOrGetter<number> = 11) {
  function flyTo(coords: LngLatTuple, options: MapFlyToOptions = {}) {
    const instance = mapRef.value
    if (!instance) return
    instance.flyTo({
      center: coords,
      zoom: options.zoom ?? Math.max(instance.getZoom(), toValue(defaultZoom)),
      duration: options.duration ?? 650,
      ...(options.pitch !== undefined ? { pitch: options.pitch } : {}),
      ...(options.bearing !== undefined ? { bearing: options.bearing } : {}),
    })
  }

  function fitPoints(points: readonly LngLatTuple[], options: MapFitOptions = {}) {
    const instance = mapRef.value
    if (!instance || points.length === 0) return

    if (points.length === 1 && points[0]) {
      flyTo(points[0], { zoom: options.maxZoom ?? 12, duration: options.duration })
      return
    }

    const bounds = computeLngLatBounds(points)
    if (!bounds) return

    if (bounds[0][0] === bounds[1][0] && bounds[0][1] === bounds[1][1]) {
      flyTo(bounds[0], { zoom: options.maxZoom ?? 12, duration: options.duration })
      return
    }

    instance.fitBounds(bounds, {
      padding: options.padding ?? 48,
      maxZoom: options.maxZoom ?? 14,
      duration: options.duration ?? 650,
    })
  }

  function zoomBy(delta: number) {
    const instance = mapRef.value
    if (!instance) return
    instance.zoomTo(instance.getZoom() + delta, { duration: 240 })
  }

  function resetNorth() {
    const instance = mapRef.value
    if (!instance) return
    instance.resetNorthPitch({ duration: 300 })
  }

  function resize() {
    const instance = mapRef.value
    if (!instance) return
    instance.resize()
  }

  return {
    flyTo,
    fitPoints,
    zoomBy,
    resetNorth,
    resize,
  }
}
