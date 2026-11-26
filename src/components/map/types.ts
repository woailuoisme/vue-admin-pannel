import type {
  GeoJSONSourceSpecification,
  Map as MaplibreMap,
  StyleSpecification,
} from 'maplibre-gl'

/** 经纬度坐标元组：[longitude, latitude] */
export type LngLatTuple = [number, number]

/** 内置矢量/栅格底图预设 */
export type MapThemePreset = 'auto' | 'positron' | 'dark-matter' | 'voyager' | 'osm-raster'

/** 语义状态色调 */
export type MapTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

/** 标注视觉形态 */
export type MapMarkerVariant = 'pin' | 'dot' | 'pulse' | 'badge'

/** HUD 浮动控件角标位置 */
export type MapHudPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** 响应式容器视图模式 */
export type MapInspectorMode = 'split' | 'map' | 'list'

/** 业务点位要素契约 */
export interface MapPointFeature<TMeta = Record<string, unknown>> {
  id: string
  title: string
  subtitle?: string
  category?: string
  tone?: MapTone
  coordinates: LngLatTuple
  metricLabel?: string
  metricValue?: string | number
  badge?: string
  address?: string
  meta?: TMeta
}

/** 路线分段配置契约 */
export interface MapRouteSegment {
  id: string
  label?: string
  coordinates: LngLatTuple[]
  color?: string
  width?: number
  opacity?: number
  dashArray?: number[]
  /** 路线已完成进度（0~1），启用时将绘制进度脉冲节点 */
  progress?: number
  active?: boolean
  startLabel?: string
  endLabel?: string
}

/** GeoJSON 通用图层渲染模式 */
export type MapGeoJsonRenderMode = 'fill' | 'line' | 'circle' | 'heatmap'

/** 图例条目契约 */
export interface MapLegendItem {
  id: string
  label: string
  color: string
  count?: number | string
  description?: string
  active?: boolean
}

/** 图层显隐切换条目 */
export interface MapLayerToggleItem {
  id: string
  label: string
  visible: boolean
  color?: string
  count?: number | string
}

/** 预设地址/网点候选（用于选点搜索下拉） */
export interface MapLocationPreset {
  id: string
  label: string
  address: string
  region?: string
  coordinates: LngLatTuple
}

/** 位置选点器双向绑定值 */
export interface MapPickedLocation {
  lng: number
  lat: number
  label?: string
  address?: string
}

/** 底图风格预设配置 */
export interface MapStylePair {
  light: string | StyleSpecification
  dark: string | StyleSpecification
}

export interface MapCanvasExpose {
  getMap: () => MaplibreMap | null
  flyTo: (coords: LngLatTuple, zoom?: number) => void
  fitPoints: (points: readonly LngLatTuple[], padding?: number) => void
  resize: () => void
}

export type MapGeoJsonSourceSpec = GeoJSONSourceSpecification
