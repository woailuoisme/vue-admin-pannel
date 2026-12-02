import { fakerZH_CN as faker } from '@faker-js/faker'
import { subHours, subMinutes } from 'date-fns'
import { MAP_TONE_HEX } from '@/components/map'
import type {
  ShowcaseChannelShare,
  ShowcaseMapBundle,
  ShowcaseMetricsBundle,
  ShowcaseOrderRecord,
  ShowcasePreset,
  ShowcaseScatterPoint,
  ShowcaseServicePatch,
  ShowcaseServiceRow,
  ShowcaseTrafficPoint,
} from '@/features/showcase/types'

const SHOWCASE_SEED = 20261127
const GENERATED_SERVICE_COUNT = 29
const SERVICE_NOUNS = [
  '边缘推理网关',
  '多模态向量检索',
  '实时特征平台',
  '日志聚合管道',
  '消息路由中台',
  '模型评测集群',
  '流量回放服务',
] as const
const CATEGORY_VALUES = ['网关集群', '检索引擎', '可观测性'] as const
const REGION_VALUES = ['cn-east', 'cn-south', 'cn-north', 'cn-west'] as const
const TIER_VALUES = ['Tier-0 核心', 'Tier-1 标准', 'Tier-2 平台'] as const
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const

const BASE_TRAFFIC: readonly ShowcaseTrafficPoint[] = [
  { label: WEEKDAYS[0]!, requests: 1420, errors: 18, latencyMs: 42 },
  { label: WEEKDAYS[1]!, requests: 1890, errors: 24, latencyMs: 39 },
  { label: WEEKDAYS[2]!, requests: 1750, errors: 15, latencyMs: 35 },
  { label: WEEKDAYS[3]!, requests: 2310, errors: 29, latencyMs: 44 },
  { label: WEEKDAYS[4]!, requests: 2680, errors: 22, latencyMs: 38 },
  { label: WEEKDAYS[5]!, requests: 2140, errors: 14, latencyMs: 31 },
  { label: WEEKDAYS[6]!, requests: 1960, errors: 12, latencyMs: 29 },
]

const SCATTER_POINTS: readonly ShowcaseScatterPoint[] = [
  { step: 1, throughput: 120, cost: 34 },
  { step: 2, throughput: 185, cost: 48 },
  { step: 3, throughput: 240, cost: 62 },
  { step: 4, throughput: 310, cost: 71 },
  { step: 5, throughput: 290, cost: 58 },
  { step: 6, throughput: 380, cost: 88 },
  { step: 7, throughput: 440, cost: 96 },
]

/** 固定锚点行工厂：每次重置时动态生成基准时间并深克隆，保证测试与重置无可变引用泄漏 */
function createAnchorServices(now = new Date()): ShowcaseServiceRow[] {
  return [
    {
      id: 'srv-1',
      code: 'EDGE-SH-01',
      name: '华东边缘推理网关集群（主节点）',
      ownerEmail: 'edge-ops@example.com',
      avatarUrl: 'https://picsum.photos/seed/showcase-avatar-1/120/120',
      coverUrl: 'https://picsum.photos/seed/showcase-cover-1/240/240',
      bannerUrl: 'https://picsum.photos/seed/showcase-banner-1/320/180',
      galleryUrls: [
        { src: 'https://picsum.photos/seed/showcase-gallery-1/240/240', alt: '机房机柜视图' },
        { url: 'https://picsum.photos/seed/showcase-gallery-2/240/240', alt: '全球拓扑节点' },
        'https://picsum.photos/seed/showcase-gallery-3/240/240',
        'https://picsum.photos/seed/showcase-gallery-4/240/240',
      ],
      tags: ['HTTPS/3', 'Anycast', 'WAF', 'AutoScale'],
      category: '网关集群',
      status: 'online',
      enabled: true,
      verified: true,
      slaScore: 99.95,
      rating: 4.9,
      reviewCount: 248,
      monthlyCostCents: 486000,
      capacityPct: 72,
      latencyMs: 18,
      latencyTrend: [24, 22, 20, 19, 18],
      growthDelta: 14.8,
      weightOrder: 10,
      accentHex: '#2563eb',
      docsUrl: 'https://docs.example.com/edge-gateway',
      supportPhone: '+86-400-880-0101',
      updatedAt: subMinutes(now, 3).toISOString(),
      region: 'cn-east',
      tierLabel: 'Tier-0 核心',
    },
    {
      id: 'srv-2',
      code: 'VEC-SZ-04',
      name: '华南多模态向量检索服务',
      ownerEmail: 'search-team@example.com',
      avatarUrl: 'https://picsum.photos/seed/showcase-avatar-2/120/120',
      coverUrl: 'https://picsum.photos/seed/showcase-cover-2/240/240',
      bannerUrl: 'https://picsum.photos/seed/showcase-banner-2/320/180',
      galleryUrls: [
        { src: 'https://picsum.photos/seed/showcase-gallery-5/240/240', alt: 'GPU 算力集群' },
        { src: 'https://picsum.photos/seed/showcase-gallery-6/240/240', alt: '链路压测监控' },
      ],
      tags: ['HNSW', 'SIMD', 'GPU'],
      category: '检索引擎',
      status: 'degraded',
      enabled: true,
      verified: false,
      slaScore: 97.4,
      rating: 4.1,
      reviewCount: 64,
      monthlyCostCents: 318500,
      capacityPct: 88,
      latencyMs: 46,
      latencyTrend: [31, 35, 39, 43, 46],
      growthDelta: -3.2,
      weightOrder: 20,
      accentHex: '#16a34a',
      docsUrl: 'https://docs.example.com/vector-search',
      supportPhone: '+86-400-880-0202',
      updatedAt: subMinutes(now, 25).toISOString(),
      region: 'cn-south',
      tierLabel: 'Tier-1 标准',
    },
    {
      id: 'srv-3',
      code: 'OBS-BJ-07',
      name: '华北可观测性指标汇聚总线',
      ownerEmail: 'observability@example.com',
      avatarUrl: 'https://picsum.photos/seed/showcase-avatar-3/120/120',
      coverUrl: 'https://picsum.photos/seed/showcase-cover-3/240/240',
      bannerUrl: 'https://picsum.photos/seed/showcase-banner-3/320/180',
      galleryUrls: [{ src: 'https://picsum.photos/seed/showcase-gallery-7/240/240', alt: '监控大屏' }],
      tags: ['Metrics', 'OTel', 'Retention'],
      category: '可观测性',
      status: 'maintenance',
      enabled: false,
      verified: true,
      slaScore: 95.2,
      rating: 3.8,
      reviewCount: 21,
      monthlyCostCents: 128900,
      capacityPct: 41,
      latencyMs: 62,
      latencyTrend: [58, 60, 61, 63, 62],
      growthDelta: 2.4,
      weightOrder: 30,
      accentHex: '#7c3aed',
      docsUrl: 'https://docs.example.com/observability-bus',
      supportPhone: '+86-400-880-0303',
      updatedAt: subHours(now, 2).toISOString(),
      region: 'cn-north',
      tierLabel: 'Tier-2 平台',
    },
  ]
}

const ACTIVE_ORDER: ShowcaseOrderRecord = {
  id: 'inf-101',
  orderNo: 'ORD-2026-8812',
  status: 'published',
  verified: true,
  amountCents: 389900,
  createdAt: '2026-01-01T00:00:00Z',
  coverUrl: 'https://picsum.photos/seed/showcase-order-cover/240/240',
  galleryUrls: [
    'https://picsum.photos/seed/showcase-order-1/180/180',
    'https://picsum.photos/seed/showcase-order-2/180/180',
    'https://picsum.photos/seed/showcase-order-3/180/180',
    'https://picsum.photos/seed/showcase-order-4/180/180',
  ],
  brandColor: '#2563eb',
  tags: ['优先履约', '企业客户', '保价发货', 'VIP支持'],
  portalUrl: '/orders/900100200300400501',
  environment: {
    Region: 'ap-east-shanghai',
    Cluster: 'prod-k8s-04',
    Protocol: 'HTTP/3 + TLS 1.3',
  },
  webhookPayload: JSON.stringify(
    { event: 'fulfillment.dispatched', orderNo: 'ORD-2026-8812', verified: true },
    null,
    2,
  ),
  lineItems: [
    { sku: 'KBD-Q1P-BLK', title: 'Keychron Q1 Pro 黑色套件', qty: 2, subtotalCents: 259800 },
    { sku: 'DOCK-TB4-SLV', title: 'CalDigit TS4 雷电 4 扩展坞', qty: 1, subtotalCents: 130100 },
  ],
  healthScore: 98,
  summary: '这是一段用于演示 Infolist textEntry limit 字符自动截断与悬停完整 Tooltip 查看的长文本摘要说明内容。',
}

const ARCHIVED_ORDER: ShowcaseOrderRecord = {
  id: 'inf-102',
  orderNo: 'ORD-2025-1029',
  status: 'archived',
  verified: false,
  amountCents: 79900,
  createdAt: '2025-11-18T08:30:00Z',
  coverUrl: '',
  galleryUrls: ['https://picsum.photos/seed/showcase-order-archived/180/180'],
  brandColor: '#64748b',
  tags: ['历史归档'],
  portalUrl: '/orders',
  environment: { Region: 'cn-north-beijing', ArchiveTier: 'ColdStorage' },
  webhookPayload: JSON.stringify({ event: 'order.archived', status: 'archived' }, null, 2),
  lineItems: [{ sku: 'PAD-AIR-GRY', title: '精密鼠标垫 Air 月岩灰', qty: 1, subtotalCents: 79900 }],
  healthScore: 76,
  summary: '历史归档快照，用于演示空图片占位回退、未认证布尔图标与状态色调动态切换。',
}

const ZONE_GEOJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: '长三角次日达保障圈', weight: 1 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [118.4, 32.3],
            [122.1, 32.1],
            [122.0, 29.8],
            [118.6, 30.0],
            [118.4, 32.3],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: '大湾区核心履约区', weight: 0.9 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [112.9, 23.4],
            [114.6, 23.3],
            [114.5, 22.1],
            [113.0, 22.2],
            [112.9, 23.4],
          ],
        ],
      },
    },
  ],
}

let services: ShowcaseServiceRow[] = []

function createGeneratedService(index: number): ShowcaseServiceRow {
  const category = faker.helpers.arrayElement(CATEGORY_VALUES)
  const noun = faker.helpers.arrayElement(SERVICE_NOUNS)
  const city = faker.location.city()
  const prefix = faker.string.alpha({ length: 3, casing: 'upper' })
  const region = faker.helpers.arrayElement(REGION_VALUES)
  const status = faker.helpers.weightedArrayElement([
    { value: 'online', weight: 6 },
    { value: 'degraded', weight: 3 },
    { value: 'maintenance', weight: 1 },
  ] as const)
  const latency = faker.number.int({ min: 12, max: 96 })

  return {
    id: `srv-${index}`,
    code: `${prefix}-${region.slice(-2).toUpperCase()}-${String(index).padStart(2, '0')}`,
    name: `${city}${noun}（${faker.helpers.arrayElement(TIER_VALUES)}）`,
    ownerEmail: faker.internet.email({ provider: 'example.com' }).toLowerCase(),
    avatarUrl: `https://picsum.photos/seed/showcase-avatar-${index}/120/120`,
    coverUrl: `https://picsum.photos/seed/showcase-cover-${index}/240/240`,
    bannerUrl: `https://picsum.photos/seed/showcase-banner-${index}/320/180`,
    galleryUrls: Array.from({ length: faker.number.int({ min: 1, max: 4 }) }, (_, imageIdx) => ({
      src: `https://picsum.photos/seed/showcase-gallery-${index}-${imageIdx}/240/240`,
      alt: `${noun}现场图 ${imageIdx + 1}`,
    })),
    tags: faker.helpers.arrayElements(
      ['HTTPS/3', 'Anycast', 'WAF', 'AutoScale', 'HNSW', 'GPU', 'OTel', 'Retention', 'CDN'],
      { min: 2, max: 4 },
    ),
    category,
    status,
    enabled: status !== 'maintenance',
    verified: faker.datatype.boolean({ probability: 0.7 }),
    slaScore: faker.number.float({ min: 92, max: 99.99, fractionDigits: 2 }),
    rating: faker.number.float({ min: 3, max: 5, fractionDigits: 1 }),
    reviewCount: faker.number.int({ min: 8, max: 420 }),
    monthlyCostCents: faker.number.int({ min: 60000, max: 520000 }),
    capacityPct: faker.number.int({ min: 18, max: 96 }),
    latencyMs: latency,
    latencyTrend: Array.from({ length: 5 }, () => Math.max(8, latency + faker.number.int({ min: -12, max: 12 }))),
    growthDelta: faker.number.float({ min: -12, max: 22, fractionDigits: 1 }),
    weightOrder: faker.number.int({ min: 1, max: 99 }),
    accentHex: faker.color.rgb({ format: 'hex', casing: 'lower' }),
    docsUrl: `https://docs.example.com/service-${index}`,
    supportPhone: faker.phone.number({ style: 'international' }),
    updatedAt: subHours(new Date(), faker.number.int({ min: 1, max: 72 })).toISOString(),
    region: faker.datatype.boolean({ probability: 0.85 }) ? region : null,
    tierLabel: faker.helpers.arrayElement(TIER_VALUES),
  }
}

/** 以固定种子重建演练数据，保证刷新与测试可复现 */
export function resetShowcaseDb(): void {
  faker.seed(SHOWCASE_SEED)
  const anchors = createAnchorServices()
  services = [
    ...anchors,
    ...Array.from({ length: GENERATED_SERVICE_COUNT }, (_, idx) => createGeneratedService(idx + anchors.length + 1)),
  ]
}

function ensureSeeded(): void {
  if (services.length === 0) {
    resetShowcaseDb()
  }
}

export function listShowcaseServices(): ShowcaseServiceRow[] {
  ensureSeeded()
  return structuredClone(services)
}

export function patchShowcaseService(id: string, patch: ShowcaseServicePatch): ShowcaseServiceRow | null {
  ensureSeeded()
  const index = services.findIndex((row) => row.id === id)
  if (index === -1) return null
  const next: ShowcaseServiceRow = {
    ...services[index]!,
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  services = services.map((row, rowIndex) => (rowIndex === index ? next : row))
  return structuredClone(next)
}

export function removeShowcaseService(id: string): boolean {
  ensureSeeded()
  const next = services.filter((row) => row.id !== id)
  if (next.length === services.length) return false
  services = next
  return true
}

export function getShowcaseOrder(preset: ShowcasePreset): ShowcaseOrderRecord {
  if (preset === 'archived') {
    return structuredClone(ARCHIVED_ORDER)
  }
  return structuredClone({
    ...ACTIVE_ORDER,
    createdAt: '2026-01-01T00:00:00Z',
  })
}

export function getShowcaseMapBundle(): ShowcaseMapBundle {
  return {
    hubs: [
      {
        id: 'hub-sh',
        title: '上海洋山智能中心仓',
        subtitle: '华东国际转运核心节点',
        category: '一级枢纽',
        tone: 'success',
        coordinates: [121.4737, 31.2304],
        metricLabel: '日吞吐',
        metricValue: '42.6k 件',
        badge: '运行正常',
        address: '上海市浦东新区洋山保税港区 A 区',
      },
      {
        id: 'hub-bj',
        title: '北京亦庄自动化分拨仓',
        subtitle: '华北干线主节点',
        category: '一级枢纽',
        tone: 'primary',
        coordinates: [116.506, 39.794],
        metricLabel: '日吞吐',
        metricValue: '31.2k 件',
        badge: '在线',
        address: '北京市经济技术开发区物流园 8 号',
      },
      {
        id: 'hub-sz',
        title: '深圳前海跨境枢纽仓',
        subtitle: '大湾区极速履约仓',
        category: '一级枢纽',
        tone: 'success',
        coordinates: [113.896, 22.528],
        metricLabel: '日吞吐',
        metricValue: '38.4k 件',
        badge: '满负荷',
        address: '深圳市前海深港合作区航海路 12 号',
      },
      {
        id: 'hub-cd',
        title: '成都双流区域分拨中心',
        subtitle: '西南多式联运基地',
        category: '二级中心',
        tone: 'warning',
        coordinates: [103.956, 30.57],
        metricLabel: '准点率',
        metricValue: '96.4%',
        badge: '天气关注',
        address: '成都市双流区航空港大道 66 号',
      },
      {
        id: 'hub-wh',
        title: '武汉东西湖中转站',
        subtitle: '华中铁水联运枢纽',
        category: '二级中心',
        tone: 'primary',
        coordinates: [114.132, 30.619],
        metricLabel: '日吞吐',
        metricValue: '24.8k 件',
        badge: '在线',
        address: '武汉市东西湖区走马岭园区 3 号',
      },
      {
        id: 'hub-xa',
        title: '西安国际港务区仓',
        subtitle: '西北中欧班列接驳节点',
        category: '二级中心',
        tone: 'danger',
        coordinates: [109.04, 34.365],
        metricLabel: '异常单',
        metricValue: '12 票',
        badge: '待巡检',
        address: '西安市国际港务区港务大道 188 号',
      },
    ],
    legend: [
      { id: 'success', label: '核心枢纽 (健康)', color: MAP_TONE_HEX.success, count: '2' },
      { id: 'primary', label: '干线枢纽 (正常)', color: MAP_TONE_HEX.primary, count: '2' },
      { id: 'warning', label: '预警节点 (拥堵/天气)', color: MAP_TONE_HEX.warning, count: '1' },
      { id: 'danger', label: '异常待巡检', color: MAP_TONE_HEX.danger, count: '1' },
    ],
    routes: [
      {
        id: 'route-east-west',
        label: '沪汉蓉高快干线',
        coordinates: [
          [121.4737, 31.2304],
          [118.7969, 32.0603],
          [114.132, 30.619],
          [103.956, 30.57],
        ],
        color: MAP_TONE_HEX.primary,
        progress: 0.64,
        active: true,
        startLabel: '上海发出',
        endLabel: '成都签收',
      },
      {
        id: 'route-north-south',
        label: '京深冷链专线',
        coordinates: [
          [116.506, 39.794],
          [114.132, 30.619],
          [113.896, 22.528],
        ],
        color: MAP_TONE_HEX.success,
        dashArray: [3, 2],
        progress: 0.35,
        startLabel: '北京起运',
        endLabel: '深圳口岸',
      },
    ],
    markerVariants: [
      {
        id: 'mk-pin',
        variant: 'pin',
        tone: 'primary',
        title: 'Pin 标准图钉（可拖拽）',
        subtitle: '拖动后自动同步坐标',
        badge: 'Draggable',
        coordinates: [121.4737, 31.2304],
        draggable: true,
      },
      {
        id: 'mk-pulse',
        variant: 'pulse',
        tone: 'success',
        title: 'Pulse 动态脉冲标注',
        subtitle: '用于实时在线/活跃在途节点',
        badge: 'Live',
        coordinates: [114.132, 30.619],
      },
      {
        id: 'mk-badge',
        variant: 'badge',
        tone: 'warning',
        title: 'Badge 文本标签标注',
        subtitle: '直出核心指标与状态摘要',
        badge: '成都 96.4%',
        coordinates: [103.956, 30.57],
      },
      {
        id: 'mk-dot',
        variant: 'dot',
        tone: 'danger',
        title: 'Dot 高密度微点标注',
        subtitle: '适合同屏大量轻量化站点',
        badge: '告警',
        coordinates: [109.04, 34.365],
      },
    ],
    presets: [
      {
        id: 'preset-sh',
        label: '上海浦东张江集散中心',
        address: '上海市浦东新区博云路 88 号',
        region: '华东区',
        coordinates: [121.608, 31.204],
      },
      {
        id: 'preset-hz',
        label: '杭州余杭未来仓',
        address: '浙江省杭州市余杭区文一西路 969 号',
        region: '华东区',
        coordinates: [120.025, 30.281],
      },
      {
        id: 'preset-sz',
        label: '深圳南山科技园前置点',
        address: '广东省深圳市南山区科苑南路 3001 号',
        region: '华南区',
        coordinates: [113.946, 22.523],
      },
    ],
    zoneGeoJson: structuredClone(ZONE_GEOJSON),
  }
}

export function buildShowcaseMetrics(jitter = 0): ShowcaseMetricsBundle {
  const traffic: ShowcaseTrafficPoint[] = BASE_TRAFFIC.map((item, idx) => ({
    label: item.label,
    requests: Math.max(400, item.requests + (((jitter * 47 + idx * 37) % 240) - 120)),
    errors: Math.max(4, item.errors + (((jitter * 19 + idx * 5) % 10) - 5)),
    latencyMs: item.latencyMs,
  }))
  const channels: ShowcaseChannelShare[] = [
    { channel: 'Web 控制台', volume: 420 + (jitter % 45) },
    { channel: 'iOS / Android', volume: 310 + (jitter % 30) },
    { channel: 'OpenAPI 网关', volume: 265 + (jitter % 25) },
    { channel: 'Webhook 事件', volume: 150 + (jitter % 18) },
  ]
  return {
    traffic,
    channels,
    scatter: [...SCATTER_POINTS],
    updatedAt: new Date().toISOString(),
  }
}
