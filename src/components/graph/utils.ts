import type { ChartConfig } from '@/components/ui/chart'
import { escapeHtml, formatNumber } from '@/lib/format'
import { i18n } from '@/locales'
import type { RelationGraphData, RelationNode } from './types'

/** 主题调色板回落顺序，与 ChartConfig 未覆盖的分组保持一致 */
export const RELATION_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const

const CSS_IDENT_RE = /^[a-zA-Z0-9_-]+$/

/**
 * 安全读取任意数据字段。
 * Unovis 访问器回调入参为 `unknown`，统一在此处收敛对象判断。
 */
export function fieldOf(datum: unknown, key: string): unknown {
  if (!datum || typeof datum !== 'object') return undefined
  return (datum as Record<string, unknown>)[key]
}

/** 浅拷贝节点与连线数组元素，防止 Unovis 内部布局就地改写调用方传入的数据 */
export function cloneRelationData(data: RelationGraphData): RelationGraphData {
  return {
    nodes: data.nodes.map((node) => ({ ...node })),
    links: data.links.map((link) => ({ ...link })),
  }
}

/** 按 id 建立原始节点索引，供事件回调与 tooltip 还原未污染的输入节点 */
export function buildNodeIndex(nodes: readonly RelationNode[]): Map<string, RelationNode> {
  const index = new Map<string, RelationNode>()
  for (const node of nodes) {
    index.set(String(node.id), node)
  }
  return index
}

/** 解析 ChartConfig 中声明的系列颜色（兼容 color 与 theme），缺失时按索引回落到主题色板 */
export function resolveRelationColor(
  config: ChartConfig,
  key: string | null | undefined,
  index = 0,
): string {
  const entry = key ? config[key] : undefined
  if (key && (entry?.color || entry?.theme)) {
    if (CSS_IDENT_RE.test(key)) return `var(--color-${key})`
    return (
      entry.color ??
      entry.theme?.light ??
      entry.theme?.dark ??
      RELATION_PALETTE[index % RELATION_PALETTE.length]!
    )
  }
  return RELATION_PALETTE[index % RELATION_PALETTE.length]!
}

/** 从节点集合中提取去重后的分组顺序，保证同组颜色稳定 */
export function collectGroups(nodes: readonly RelationNode[], groupKey: string): string[] {
  const groups: string[] = []
  for (const node of nodes) {
    const group = fieldOf(node, groupKey)
    if (typeof group === 'string' && group && !groups.includes(group)) groups.push(group)
  }
  return groups
}

/** 按分组取色：同组在整个图内保持一致，未命中配置时回落到色板 */
export function resolveGroupColor(
  config: ChartConfig,
  group: string | null | undefined,
  groups: readonly string[],
): string {
  if (!group) return resolveRelationColor(config, null, 0)
  return resolveRelationColor(config, group, Math.max(0, groups.indexOf(group)))
}

/** 分组显示名：优先取 ChartConfig 的 label，缺失时回退分组键本身 */
export function resolveGroupLabel(config: ChartConfig, group: string | null | undefined): string {
  if (!group) return ''
  const label = config[group]?.label
  return typeof label === 'string' ? label : group
}

/** 数值格式化：按当前应用语言千分位格式化并附带可选单位 */
export function formatRelationValue(value: number, suffix = ''): string {
  return `${formatNumber(value, i18n.global.locale.value)}${suffix}`
}

/** 读取正向流向/关系权重，非正数回退为 0 */
export function positiveLinkValue(link: unknown, linkValueKey: string): number {
  const raw = fieldOf(link, linkValueKey)
  return typeof raw === 'number' && raw > 0 ? raw : 0
}

/** Unovis 事件回调可能直接给出节点，也可能包裹在 datum 中；传入索引时优先还原原始节点 */
export function unwrapRelationNode(
  datum: unknown,
  sourceById?: ReadonlyMap<string, RelationNode>,
): RelationNode | null {
  if (!datum || typeof datum !== 'object') return null
  const nested = (datum as { datum?: unknown }).datum
  const node = nested && typeof nested === 'object' ? nested : datum
  const id = fieldOf(node, 'id')
  if (id === undefined || id === null) return null
  return sourceById?.get(String(id)) ?? (node as RelationNode)
}

/** 创建 Graph / Sankey / Chord 共用的节点分组、标签与着色访问器 */
export function createRelationAccessors(options: {
  getConfig: () => ChartConfig
  getGroups: () => readonly string[]
  getNodeLabelKey: () => string
  getNodeGroupKey: () => string
}) {
  function groupOf(datum: unknown): string | undefined {
    const raw = fieldOf(datum, options.getNodeGroupKey())
    return typeof raw === 'string' && raw ? raw : undefined
  }

  function labelOf(datum: unknown): string {
    const raw = fieldOf(datum, options.getNodeLabelKey())
    if (raw !== undefined && raw !== null) return String(raw)
    const id = fieldOf(datum, 'id')
    return id === undefined || id === null ? '' : String(id)
  }

  function nodeColor(datum: unknown): string {
    return resolveGroupColor(options.getConfig(), groupOf(datum), options.getGroups())
  }

  return { groupOf, labelOf, nodeColor }
}

/** 创建统一的节点点击事件映射 */
export function createNodeClickEvents(
  selector: string,
  getSourceById: () => ReadonlyMap<string, RelationNode>,
  onNodeClick: (node: RelationNode) => void,
) {
  return {
    [selector]: {
      click: (datum: unknown) => {
        const node = unwrapRelationNode(datum, getSourceById())
        if (node) onNodeClick(node)
      },
    },
  }
}

/** 创建统一的节点 HTML tooltip trigger 映射 */
export function createNodeTooltipTriggers(options: {
  selector: string
  getConfig: () => ChartConfig
  getNodeValueKey: () => string
  getSourceById: () => ReadonlyMap<string, RelationNode>
  groupOf: (datum: unknown) => string | undefined
  labelOf: (datum: unknown) => string
}) {
  return {
    [options.selector]: (datum: unknown): string => {
      const node = unwrapRelationNode(datum, options.getSourceById())
      if (!node) return ''
      const config = options.getConfig()
      const group = options.groupOf(node)
      const value = fieldOf(node, options.getNodeValueKey())
      const meta = [
        group ? escapeHtml(resolveGroupLabel(config, group)) : '',
        typeof value === 'number' ? escapeHtml(formatRelationValue(value)) : '',
      ].filter(Boolean)

      return [
        '<div class="border-border/50 bg-background grid min-w-32 gap-1 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl">',
        `<div class="font-medium text-foreground">${escapeHtml(options.labelOf(node))}</div>`,
        meta.length
          ? `<div class="flex items-center gap-1.5 text-muted-foreground">${meta.join('<span>·</span>')}</div>`
          : '',
        '</div>',
      ].join('')
    },
  }
}
