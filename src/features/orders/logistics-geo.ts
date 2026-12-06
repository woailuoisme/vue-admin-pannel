import type { LngLatTuple, MapLocationPreset, MapTone } from '@/components/map'
import { m } from '@/paraglide/messages'
import type { OrderDetail, OrderStatus } from './api'

export interface HubGeoConfig {
  id: string
  getLabel: () => string
  getRegion: () => string
  getAddress: () => string
  coordinates: LngLatTuple
  orderCount: number
  tone: MapTone
}

export interface ResolvedHubGeo extends HubGeoConfig {
  label: string
  region: string
  address: string
}

export const FULFILLMENT_HUBS: readonly HubGeoConfig[] = [
  {
    id: 'hub-shanghai',
    getLabel: () => m.hubs_shanghai_label(),
    getRegion: () => m.hubs_shanghai_region(),
    getAddress: () => m.hubs_shanghai_address(),
    coordinates: [121.1642, 31.2981],
    orderCount: 142,
    tone: 'success',
  },
  {
    id: 'hub-beijing',
    getLabel: () => m.hubs_beijing_label(),
    getRegion: () => m.hubs_beijing_region(),
    getAddress: () => m.hubs_beijing_address(),
    coordinates: [116.5128, 39.7962],
    orderCount: 98,
    tone: 'primary',
  },
  {
    id: 'hub-guangzhou',
    getLabel: () => m.hubs_guangzhou_label(),
    getRegion: () => m.hubs_guangzhou_region(),
    getAddress: () => m.hubs_guangzhou_address(),
    coordinates: [113.6634, 22.6813],
    orderCount: 116,
    tone: 'success',
  },
  {
    id: 'hub-chengdu',
    getLabel: () => m.hubs_chengdu_label(),
    getRegion: () => m.hubs_chengdu_region(),
    getAddress: () => m.hubs_chengdu_address(),
    coordinates: [103.9472, 30.5784],
    orderCount: 64,
    tone: 'warning',
  },
  {
    id: 'hub-wuhan',
    getLabel: () => m.hubs_wuhan_label(),
    getRegion: () => m.hubs_wuhan_region(),
    getAddress: () => m.hubs_wuhan_address(),
    coordinates: [114.1369, 30.6194],
    orderCount: 83,
    tone: 'primary',
  },
  {
    id: 'hub-xian',
    getLabel: () => m.hubs_xian_label(),
    getRegion: () => m.hubs_xian_region(),
    getAddress: () => m.hubs_xian_address(),
    coordinates: [109.0485, 34.3657],
    orderCount: 41,
    tone: 'neutral',
  },
]

export function resolveHubGeo(hub: HubGeoConfig): ResolvedHubGeo {
  return {
    ...hub,
    label: hub.getLabel(),
    region: hub.getRegion(),
    address: hub.getAddress(),
  }
}

const CITY_MATCHERS: readonly { keywords: string[]; coordinates: LngLatTuple }[] = [
  { keywords: ['上海', 'shanghai', '浦东', '徐汇', '静安'], coordinates: [121.4737, 31.2304] },
  { keywords: ['北京', 'beijing', '朝阳', '海淀'], coordinates: [116.4074, 39.9042] },
  { keywords: ['广州', 'guangzhou', '天河', '深圳', 'shenzhen'], coordinates: [113.2644, 23.1291] },
  { keywords: ['杭州', 'hangzhou', '西湖', '余杭'], coordinates: [120.1551, 30.2741] },
  { keywords: ['成都', 'chengdu', '锦江', '武侯'], coordinates: [104.0665, 30.5723] },
  { keywords: ['武汉', 'wuhan', '武昌', '江汉'], coordinates: [114.3055, 30.5928] },
  { keywords: ['西安', 'xian', '雁塔'], coordinates: [108.9398, 34.3416] },
  { keywords: ['南京', 'nanjing', '鼓楼'], coordinates: [118.7969, 32.0603] },
]

export function getLocationPresets(): readonly MapLocationPreset[] {
  return FULFILLMENT_HUBS.map((hub) => {
    const resolved = resolveHubGeo(hub)
    return {
      id: resolved.id,
      label: resolved.label,
      region: resolved.region,
      address: resolved.address,
      coordinates: resolved.coordinates,
    }
  })
}

export interface OrderLogisticsTrace {
  originHub: ResolvedHubGeo
  destination: LngLatTuple
  routeCoordinates: LngLatTuple[]
  progress: number
}

const STATUS_PROGRESS: Record<OrderStatus, number> = {
  pending: 0.12,
  paid: 0.35,
  shipped: 0.72,
  completed: 1,
  cancelled: 0,
}

/** 根据订单收货地址及状态生成确定性仓库与履约路径 */
export function resolveOrderLogisticsTrace(order: OrderDetail): OrderLogisticsTrace {
  const normalizedAddr = order.shippingAddress.toLowerCase()
  const matchedCity = CITY_MATCHERS.find((entry) => entry.keywords.some((kw) => normalizedAddr.includes(kw)))

  const destination: LngLatTuple = matchedCity?.coordinates ?? [120.1551, 30.2741]

  // 根据订单 ID hash 确定发出枢纽（保证同单稳定一致）
  let hash = 0
  for (let i = 0; i < order.id.length; i += 1) {
    hash = (hash * 31 + order.id.charCodeAt(i)) % 997
  }
  const rawOriginHub = FULFILLMENT_HUBS[hash % 4] ?? FULFILLMENT_HUBS[0]!
  const originHub = resolveHubGeo(rawOriginHub)

  // 构造平滑中间转运折线节点，呈现真实跨省公路/航路感
  const midLng = (originHub.coordinates[0] + destination[0]) / 2 + 0.35
  const midLat = (originHub.coordinates[1] + destination[1]) / 2 + 0.42
  const routeCoordinates: LngLatTuple[] =
    originHub.coordinates[0] === destination[0] && originHub.coordinates[1] === destination[1]
      ? [originHub.coordinates, [destination[0] + 0.18, destination[1] + 0.12]]
      : [originHub.coordinates, [midLng, midLat], destination]

  return {
    originHub,
    destination,
    routeCoordinates,
    progress: STATUS_PROGRESS[order.status],
  }
}
