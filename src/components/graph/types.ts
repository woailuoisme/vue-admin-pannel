import type { GraphInputLink, GraphInputNode } from '@unovis/ts/types/graph'

/**
 * 关系图节点：在 Unovis 图节点基础上统一 `id` / `label` / `group` / `value` 约定，
 * 并允许业务携带任意自定义字段用于 tooltip 或回调。
 */
export type RelationNode = GraphInputNode & {
  id: string
  label?: string
  group?: string
  value?: number
  [key: string]: unknown
}

/** 关系图连线：`source` / `target` 引用节点 id，`value` 表示流向权重 */
export type RelationLink = GraphInputLink & {
  source: string
  target: string
  value?: number
  [key: string]: unknown
}

/** 图数据集合，同时适用于 Graph / Sankey / Chord */
export interface RelationGraphData<
  N extends RelationNode = RelationNode,
  L extends RelationLink = RelationLink,
> {
  nodes: N[]
  links: L[]
}

/**
 * Graph 布局类型：
 * - `force` / `circular` / `concentric` 为内置 d3 布局
 * - `dagre` / `elk` / `parallel` 为分层布局，适合依赖关系与流程图
 */
export type RelationLayoutKind = 'force' | 'circular' | 'concentric' | 'dagre' | 'elk' | 'parallel'

/** 矩形树图的平面数据行：层级字段由 `layers` 指定 */
export type TreemapRow = Record<string, string | number>
