import type {
  LngLatTuple,
  MapLegendItem,
  MapLocationPreset,
  MapMarkerVariant,
  MapPointFeature,
  MapRouteSegment,
  MapTone,
} from '@/components/map'

export type ShowcaseServiceStatus = 'online' | 'degraded' | 'maintenance'

export interface ShowcaseServiceImage {
  src?: string | null
  url?: string | null
  alt?: string | null
}

/** 服务节点演练行（由 MSW `/showcase/services` 提供） */
export type ShowcaseServiceRow = {
  id: string
  code: string
  name: string
  ownerEmail: string
  avatarUrl: string
  coverUrl: string
  bannerUrl: string
  galleryUrls: Array<string | ShowcaseServiceImage>
  tags: string[]
  category: string
  status: ShowcaseServiceStatus
  enabled: boolean
  verified: boolean
  slaScore: number
  rating: number
  reviewCount: number
  monthlyCostCents: number
  capacityPct: number
  latencyMs: number
  latencyTrend: number[]
  growthDelta: number
  weightOrder: number
  accentHex: string
  docsUrl: string
  supportPhone: string
  updatedAt: string
  region: string | null
  tierLabel: string
}

export type ShowcaseServicePatch = Partial<
  Pick<ShowcaseServiceRow, 'status' | 'enabled' | 'verified' | 'weightOrder'>
>

export interface ShowcaseOrderLineItem {
  sku: string
  title: string
  qty: number
  subtotalCents: number
}

/** Infolist 演练记录（由 MSW `/showcase/orders` 提供） */
export type ShowcaseOrderRecord = {
  id: string
  orderNo: string
  status: 'published' | 'archived'
  verified: boolean
  amountCents: number
  createdAt: string
  coverUrl: string
  galleryUrls: string[]
  brandColor: string
  tags: string[]
  portalUrl: string
  environment: Record<string, string>
  webhookPayload: string
  lineItems: ShowcaseOrderLineItem[]
  healthScore: number
  summary: string
}

export type ShowcasePreset = 'active' | 'archived'

export interface ShowcaseOrdersResponse {
  preset: ShowcasePreset
  record: ShowcaseOrderRecord
}

export interface ShowcaseMarkerDemo {
  id: string
  variant: MapMarkerVariant
  tone: MapTone
  title: string
  subtitle: string
  badge: string
  draggable?: boolean
  coordinates: LngLatTuple
}

/** 地图页演练数据包（由 MSW `/showcase/map` 提供） */
export interface ShowcaseMapBundle {
  hubs: MapPointFeature[]
  legend: MapLegendItem[]
  routes: MapRouteSegment[]
  markerVariants: ShowcaseMarkerDemo[]
  presets: MapLocationPreset[]
  zoneGeoJson: GeoJSON.FeatureCollection
}

export type ShowcaseTrafficPoint = {
  label: string
  requests: number
  errors: number
  latencyMs: number
}

export type ShowcaseChannelShare = {
  channel: string
  volume: number
}

export type ShowcaseScatterPoint = {
  step: number
  throughput: number
  cost: number
}

/** Widget 页演练数据包（由 MSW `/showcase/metrics` 提供） */
export interface ShowcaseMetricsBundle {
  traffic: ShowcaseTrafficPoint[]
  channels: ShowcaseChannelShare[]
  scatter: ShowcaseScatterPoint[]
  updatedAt: string
}

export interface ShowcaseProductSubmission {
  id: string
  title: string
  category: string
  createdAt: string
}
