export { default as MapCanvas, type MapCanvasProps } from './MapCanvas.vue'
export { default as MapRichMarker, type MapRichMarkerProps } from './MapRichMarker.vue'
export { default as MapClusterLayer, type MapClusterLayerProps } from './MapClusterLayer.vue'
export { default as MapRouteLayer, type MapRouteLayerProps } from './MapRouteLayer.vue'
export { default as MapGeoJsonLayer, type MapGeoJsonLayerProps } from './MapGeoJsonLayer.vue'
export { default as MapToolbarHud, type MapToolbarHudProps } from './MapToolbarHud.vue'
export { default as MapLegendHud, type MapLegendHudProps } from './MapLegendHud.vue'
export { default as MapLocationPicker, type MapLocationPickerProps } from './MapLocationPicker.vue'
export { default as MapLocationCard, type MapLocationCardProps } from './MapLocationCard.vue'
export {
  default as MapInspectorLayout,
  type MapInspectorLayoutProps,
} from './MapInspectorLayout.vue'

export {
  MAP_CONTEXT_KEY,
  createMapCommands,
  provideMapContext,
  tryUseMapContext,
  useMapContext,
  type MapContextValue,
  type MapFitOptions,
  type MapFlyToOptions,
} from './useMapContext'

export {
  MAP_STYLE_PRESETS,
  MAP_TONE_CLASSES,
  MAP_TONE_HEX,
  buildMapExternalNavUrl,
  computeLngLatBounds,
  computeRouteDistanceKm,
  formatLngLat,
  haversineDistanceKm,
  interpolateRoutePosition,
  pointsToGeoJson,
  resolveMapStylePair,
} from './geo'

export type {
  LngLatTuple,
  MapCanvasExpose,
  MapGeoJsonRenderMode,
  MapGeoJsonSourceSpec,
  MapHudPosition,
  MapInspectorMode,
  MapLayerToggleItem,
  MapLegendItem,
  MapLocationPreset,
  MapMarkerVariant,
  MapPickedLocation,
  MapPointFeature,
  MapRouteSegment,
  MapStylePair,
  MapThemePreset,
  MapTone,
} from './types'
