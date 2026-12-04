import type { LngLatTuple, MapPointFeature, MapStylePair, MapThemePreset, MapTone } from './types'

const EARTH_RADIUS_KM = 6371

const OSM_RASTER_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster' as const,
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
}

/** 内置公开免 Key 底图预设 */
export const MAP_STYLE_PRESETS: Record<Exclude<MapThemePreset, 'auto'>, MapStylePair> = {
  positron: {
    light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  },
  'dark-matter': {
    light: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  },
  voyager: {
    light: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
    dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  },
  'osm-raster': {
    light: OSM_RASTER_STYLE,
    dark: OSM_RASTER_STYLE,
  },
}

/** 语义色到十六进制的稳定映射（用于 MapLibre Canvas 图层表达式） */
export const MAP_TONE_HEX: Record<MapTone, string> = {
  primary: '#0ea5e9',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  neutral: '#64748b',
}

/** 聚合气泡分段色阶、高亮路线色与热力图色带（供 MapLibre Canvas 表达式统一引用） */
export const MAP_CLUSTER_COLORS: [string, string, string] = ['#38bdf8', '#0284c7', '#0369a1']
export const MAP_ROUTE_ACTIVE_HEX = '#0284c7'
export const MAP_CONTRAST_LIGHT_HEX = '#ffffff'
export const MAP_HEATMAP_COLOR_RAMP = [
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
] as const

/** 语义色到 Tailwind 样式类的映射（用于 HTML DOM 标注与 HUD） */
export const MAP_TONE_CLASSES: Record<MapTone, { dot: string; ring: string; badge: string; softBg: string }> = {
  primary: {
    dot: 'bg-primary text-primary-foreground border-background',
    ring: 'bg-primary/30',
    badge: 'border-primary/30 bg-primary/15 text-primary',
    softBg: 'bg-primary',
  },
  success: {
    dot: 'bg-chart-2 text-primary-foreground border-background',
    ring: 'bg-chart-2/30',
    badge: 'border-chart-2/30 bg-chart-2/15 text-chart-2',
    softBg: 'bg-chart-2',
  },
  warning: {
    dot: 'bg-chart-1 text-primary-foreground border-background',
    ring: 'bg-chart-1/30',
    badge: 'border-chart-1/30 bg-chart-1/15 text-chart-1',
    softBg: 'bg-chart-1',
  },
  danger: {
    dot: 'bg-destructive text-primary-foreground border-background',
    ring: 'bg-destructive/30',
    badge: 'border-destructive/30 bg-destructive/15 text-destructive',
    softBg: 'bg-destructive',
  },
  neutral: {
    dot: 'bg-muted-foreground text-background border-background',
    ring: 'bg-muted-foreground/30',
    badge: 'border-border bg-muted text-muted-foreground',
    softBg: 'bg-muted-foreground',
  },
}

/** 角度转弧度 */
function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

/** 计算一组坐标的轴对齐地理包围盒 `[[minLng, minLat], [maxLng, maxLat]]` */
export function computeLngLatBounds(points: readonly LngLatTuple[]): [LngLatTuple, LngLatTuple] | null {
  if (points.length === 0) return null

  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity

  for (const [lng, lat] of points) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue
    if (lng < minLng) minLng = lng
    if (lat < minLat) minLat = lat
    if (lng > maxLng) maxLng = lng
    if (lat > maxLat) maxLat = lat
  }

  if (!Number.isFinite(minLng)) return null
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ]
}

/** 使用 Haversine 公式计算两点间的球面直线距离（单位：km） */
export function haversineDistanceKm(a: LngLatTuple, b: LngLatTuple): number {
  const [lng1, lat1] = a
  const [lng2, lat2] = b
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const rLat1 = toRadians(lat1)
  const rLat2 = toRadians(lat2)

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

/** 计算多点折线总里程（单位：km） */
export function computeRouteDistanceKm(coords: readonly LngLatTuple[]): number {
  if (coords.length < 2) return 0
  let total = 0
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1]
    const curr = coords[i]
    if (prev && curr) {
      total += haversineDistanceKm(prev, curr)
    }
  }
  return total
}

/** 按比例进度（0..1）沿折线长度线性插值计算当前实时坐标点 */
export function interpolateRoutePosition(coords: readonly LngLatTuple[], progress: number): LngLatTuple | null {
  if (coords.length === 0) return null
  if (coords.length === 1) return coords[0] ?? null

  const clamped = Math.min(1, Math.max(0, progress))
  const first = coords[0]
  const last = coords[coords.length - 1]
  if (!first || !last) return null
  if (clamped === 0) return first
  if (clamped === 1) return last

  const segmentLengths: number[] = []
  let totalLength = 0
  for (let i = 1; i < coords.length; i += 1) {
    const a = coords[i - 1]
    const b = coords[i]
    const len = a && b ? haversineDistanceKm(a, b) : 0
    segmentLengths.push(len)
    totalLength += len
  }

  if (totalLength === 0) return first
  const targetDist = totalLength * clamped
  let walked = 0

  for (let i = 0; i < segmentLengths.length; i += 1) {
    const segLen = segmentLengths[i] ?? 0
    const start = coords[i]
    const end = coords[i + 1]
    if (!start || !end) continue
    if (walked + segLen >= targetDist || i === segmentLengths.length - 1) {
      const ratio = segLen > 0 ? (targetDist - walked) / segLen : 0
      return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio]
    }
    walked += segLen
  }

  return last
}

/** 将业务点位集合转换为标准 GeoJSON Point FeatureCollection */
export function pointsToGeoJson<TMeta = Record<string, unknown>>(
  points: readonly MapPointFeature<TMeta>[],
): GeoJSON.FeatureCollection<GeoJSON.Point, Record<string, unknown>> {
  return {
    type: 'FeatureCollection',
    features: points.map((pt) => ({
      type: 'Feature',
      id: pt.id,
      geometry: {
        type: 'Point',
        coordinates: pt.coordinates,
      },
      properties: {
        id: pt.id,
        title: pt.title,
        subtitle: pt.subtitle ?? '',
        category: pt.category ?? '',
        tone: pt.tone ?? 'primary',
        toneColor: MAP_TONE_HEX[pt.tone ?? 'primary'],
        metricValue: pt.metricValue ?? 1,
        metricLabel: pt.metricLabel ?? '',
        badge: pt.badge ?? '',
        address: pt.address ?? '',
      },
    })),
  }
}

/** 格式化坐标为可读字符串 */
export function formatLngLat(coords: LngLatTuple, precision = 4): string {
  const [lng, lat] = coords
  return `${lng.toFixed(precision)}, ${lat.toFixed(precision)}`
}

/** 生成标准外链地图导航地址 */
export function buildMapExternalNavUrl(coords: LngLatTuple, zoom = 14): string {
  const [lng, lat] = coords
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=${zoom}/${lat.toFixed(6)}/${lng.toFixed(6)}`
}

/** 按预设名解析明暗双底图配置 */
export function resolveMapStylePair(preset: MapThemePreset, customStyles?: MapStylePair): MapStylePair {
  if (customStyles) return customStyles
  if (preset === 'auto') return MAP_STYLE_PRESETS.positron
  return MAP_STYLE_PRESETS[preset]
}
