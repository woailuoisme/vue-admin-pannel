import type { LngLatTuple, MapLocationPreset, MapPointFeature, MapTone } from '@/components/map'
import type { OrderDetail, OrderStatus } from './resource'

export interface HubGeoConfig {
  id: string
  label: string
  region: string
  address: string
  coordinates: LngLatTuple
  orderCount: number
  tone: MapTone
}

export const FULFILLMENT_HUBS: readonly HubGeoConfig[] = [
  {
    id: 'hub-shanghai',
    label: '华东 · 上海嘉定智慧仓',
    region: '华东',
    address: '上海市嘉定区安亭物流大道 188 号',
    coordinates: [121.1642, 31.2981],
    orderCount: 142,
    tone: 'success',
  },
  {
    id: 'hub-beijing',
    label: '华北 · 北京大兴分拨中心',
    region: '华北',
    address: '北京市大兴区亦庄经济技术开发区科创路 36 号',
    coordinates: [116.5128, 39.7962],
    orderCount: 98,
    tone: 'primary',
  },
  {
    id: 'hub-guangzhou',
    label: '华南 · 广州南沙保税仓',
    region: '华南',
    address: '广东省广州市南沙区龙穴大道南 12 号',
    coordinates: [113.6634, 22.6813],
    orderCount: 116,
    tone: 'success',
  },
  {
    id: 'hub-chengdu',
    label: '西南 · 成都双流冷链枢纽',
    region: '西南',
    address: '四川省成都市双流区空港物流园区 88 号',
    coordinates: [103.9472, 30.5784],
    orderCount: 64,
    tone: 'warning',
  },
  {
    id: 'hub-wuhan',
    label: '华中 · 武汉东西湖集散中心',
    region: '华中',
    address: '湖北省武汉市东西湖区革新大道 210 号',
    coordinates: [114.1369, 30.6194],
    orderCount: 83,
    tone: 'primary',
  },
  {
    id: 'hub-xian',
    label: '西北 · 西安国际港务仓',
    region: '西北',
    address: '陕西省西安市灞桥区港务大道 99 号',
    coordinates: [109.0485, 34.3657],
    orderCount: 41,
    tone: 'neutral',
  },
]

const SHIPPING_HUB_PRESETS: readonly MapLocationPreset[] = FULFILLMENT_HUBS.map((hub) => ({
  id: hub.id,
  label: hub.label,
  region: hub.region,
  address: hub.address,
  coordinates: hub.coordinates,
}))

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
  return SHIPPING_HUB_PRESETS
}

export function buildDashboardFulfillmentPoints(): MapPointFeature[] {
  return FULFILLMENT_HUBS.map((hub) => ({
    id: hub.id,
    title: hub.label,
    subtitle: hub.region,
    category: hub.region,
    address: hub.address,
    coordinates: hub.coordinates,
    tone: hub.tone,
    badge: hub.region,
    metricLabel: '单',
    metricValue: hub.orderCount,
  }))
}

export function buildDashboardDensityGeoJson(): GeoJSON.FeatureCollection<
  GeoJSON.Point,
  { metricValue: number; title: string }
> {
  return {
    type: 'FeatureCollection',
    features: FULFILLMENT_HUBS.map((hub) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: hub.coordinates },
      properties: { metricValue: hub.orderCount / 30, title: hub.label },
    })),
  }
}

export interface OrderLogisticsTrace {
  originHub: HubGeoConfig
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
  const matchedCity = CITY_MATCHERS.find((entry) =>
    entry.keywords.some((kw) => normalizedAddr.includes(kw)),
  )

  const destination: LngLatTuple = matchedCity?.coordinates ?? [120.1551, 30.2741]

  // 根据订单 ID hash 确定发出枢纽（保证同单稳定一致）
  let hash = 0
  for (let i = 0; i < order.id.length; i += 1) {
    hash = (hash * 31 + order.id.charCodeAt(i)) % 997
  }
  const originHub = FULFILLMENT_HUBS[hash % 4] ?? FULFILLMENT_HUBS[0]!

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
