import type { ChartConfig } from '@/components/ui/chart'
import type { RelationGraphData, RelationLayoutKind, TreemapRow } from '@/components/graph'

/** Graph 可选布局，附带给演示切换器使用的中文标签 */
export const GRAPH_LAYOUT_OPTIONS: ReadonlyArray<{
  value: RelationLayoutKind
  label: string
}> = [
  { value: 'force', label: '力导向' },
  { value: 'circular', label: '环形' },
  { value: 'concentric', label: '同心圆' },
  { value: 'dagre', label: '分层 Dagre' },
]

export const serviceGraphConfig: ChartConfig = {
  edge: { label: '接入层', color: 'var(--chart-1)' },
  core: { label: '核心服务', color: 'var(--chart-2)' },
  data: { label: '数据与中间件', color: 'var(--chart-3)' },
}

/** 微服务依赖图：演示 force / 分层布局与节点点击下钻 */
export const serviceGraph: RelationGraphData = {
  nodes: [
    { id: 'gateway', label: 'API 网关', group: 'edge', value: 1280 },
    { id: 'bff', label: 'BFF 聚合层', group: 'edge', value: 940 },
    { id: 'auth', label: '认证服务', group: 'core', value: 860 },
    { id: 'order', label: '订单服务', group: 'core', value: 720 },
    { id: 'payment', label: '支付服务', group: 'core', value: 640 },
    { id: 'inventory', label: '库存服务', group: 'core', value: 480 },
    { id: 'search', label: '搜索服务', group: 'core', value: 520 },
    { id: 'cache', label: 'Redis 缓存', group: 'data', value: 1500 },
    { id: 'mysql', label: 'MySQL 主库', group: 'data', value: 980 },
    { id: 'mq', label: '消息队列', group: 'data', value: 760 },
    { id: 'olap', label: 'OLAP 数仓', group: 'data', value: 420 },
  ],
  links: [
    { source: 'gateway', target: 'bff', value: 980 },
    { source: 'gateway', target: 'auth', value: 260 },
    { source: 'bff', target: 'order', value: 520 },
    { source: 'bff', target: 'search', value: 340 },
    { source: 'order', target: 'payment', value: 420 },
    { source: 'order', target: 'inventory', value: 380 },
    { source: 'order', target: 'mq', value: 300 },
    { source: 'auth', target: 'cache', value: 620 },
    { source: 'search', target: 'cache', value: 280 },
    { source: 'search', target: 'olap', value: 180 },
    { source: 'payment', target: 'mysql', value: 360 },
    { source: 'inventory', target: 'mysql', value: 240 },
    { source: 'mq', target: 'olap', value: 220 },
  ],
}

export const trafficSankeyConfig: ChartConfig = {
  channel: { label: '流量入口', color: 'var(--chart-1)' },
  service: { label: '服务处理', color: 'var(--chart-2)' },
  result: { label: '最终结果', color: 'var(--chart-3)' },
}

/** 渠道到成交流量的桑基流向 */
export const trafficSankey: RelationGraphData = {
  nodes: [
    { id: 'web', label: 'Web 端', group: 'channel' },
    { id: 'app', label: 'App', group: 'channel' },
    { id: 'mini', label: '小程序', group: 'channel' },
    { id: 'search', label: '搜索服务', group: 'service' },
    { id: 'order', label: '订单服务', group: 'service' },
    { id: 'paid', label: '支付成功', group: 'result' },
    { id: 'cancel', label: '取消 / 退款', group: 'result' },
  ],
  links: [
    { source: 'web', target: 'search', value: 320 },
    { source: 'app', target: 'search', value: 210 },
    { source: 'mini', target: 'search', value: 150 },
    { source: 'web', target: 'order', value: 140 },
    { source: 'app', target: 'order', value: 260 },
    { source: 'mini', target: 'order', value: 90 },
    { source: 'search', target: 'order', value: 380 },
    { source: 'order', target: 'paid', value: 520 },
    { source: 'order', target: 'cancel', value: 120 },
  ],
}

export const teamChordConfig: ChartConfig = {
  frontend: { label: '前端', color: 'var(--chart-1)' },
  backend: { label: '后端', color: 'var(--chart-2)' },
  design: { label: '设计', color: 'var(--chart-3)' },
  qa: { label: '测试', color: 'var(--chart-4)' },
  ops: { label: '运维', color: 'var(--chart-5)' },
}

/** 团队协作强度弦图，值为协同人次 */
export const teamChord: RelationGraphData = {
  nodes: [
    { id: 'frontend', label: '前端', group: 'frontend' },
    { id: 'backend', label: '后端', group: 'backend' },
    { id: 'design', label: '设计', group: 'design' },
    { id: 'qa', label: '测试', group: 'qa' },
    { id: 'ops', label: '运维', group: 'ops' },
  ],
  links: [
    { source: 'frontend', target: 'design', value: 38 },
    { source: 'frontend', target: 'backend', value: 42 },
    { source: 'frontend', target: 'qa', value: 26 },
    { source: 'backend', target: 'qa', value: 34 },
    { source: 'backend', target: 'ops', value: 30 },
    { source: 'backend', target: 'design', value: 16 },
    { source: 'design', target: 'qa', value: 12 },
    { source: 'qa', target: 'ops', value: 18 },
  ],
}

export const catalogTreemapConfig: ChartConfig = {
  数码: { label: '数码', color: 'var(--chart-1)' },
  家居: { label: '家居', color: 'var(--chart-2)' },
  食品: { label: '食品', color: 'var(--chart-3)' },
}

/** 品类销售占比矩形树图，第一层为品类、第二层为子类 */
export const catalogTreemap: TreemapRow[] = [
  { branch: '数码', leaf: '手机', value: 420 },
  { branch: '数码', leaf: '笔记本', value: 260 },
  { branch: '数码', leaf: '配件', value: 140 },
  { branch: '家居', leaf: '沙发', value: 180 },
  { branch: '家居', leaf: '灯具', value: 90 },
  { branch: '家居', leaf: '收纳', value: 60 },
  { branch: '食品', leaf: '生鲜', value: 240 },
  { branch: '食品', leaf: '零食', value: 130 },
  { branch: '食品', leaf: '酒水', value: 80 },
]
