import type { Component } from 'vue'
import { Folder } from '@lucide/vue'
import { resolveLabel } from '@/lib/reactive'
import type { ResourceMetaEntry } from '@/lib/resource-meta'
import type { ResourceAction } from '@/types/permission'

export interface AppNavNodeConfig {
  id: string
  /** 引用已注册 Resource 名称：自动复用 label、路由、图标与 can('list') 权限裁剪 */
  resource?: string
  title?: string | (() => string)
  to?: string
  icon?: Component
  badge?: string | number | (() => string | number | undefined)
  defaultOpen?: boolean
  hidden?: boolean | (() => boolean)
  searchable?: boolean
  matchPaths?: readonly string[]
  children?: readonly AppNavNodeConfig[]
}

export interface AppNavGroupConfig {
  key: string
  label?: string | (() => string)
  items: readonly AppNavNodeConfig[]
}

export interface AppNavigationSchema {
  groups: readonly AppNavGroupConfig[]
  extraRoutes?: readonly AppNavNodeConfig[]
}

export interface ResolvedNavItem {
  id: string
  title: string
  to?: string
  icon?: Component
  badge?: string | number
  defaultOpen: boolean
  searchable?: boolean
  matchPaths?: readonly string[]
  children: readonly ResolvedNavItem[]
}

export interface ResolvedNavGroup {
  key: string
  label?: string
  items: readonly ResolvedNavItem[]
}

export interface NavFlatLeafItem {
  id?: string
  title: string
  to: string
  icon: Component
  order: number
  parentTitle?: string
  groupKey?: string
  groupTitle?: string
  source?: 'nav' | 'extra'
  badge?: string | number
  matchPaths?: readonly string[]
}

export interface NavBreadcrumbItem {
  id: string
  title: string
  to?: string
}

export type NavPermissionChecker = (resource: string, action: ResourceAction) => boolean

function resolveBadge(
  value: string | number | (() => string | number | undefined) | undefined,
): string | number | undefined {
  if (value === undefined) return undefined
  return typeof value === 'function' ? value() : value
}

function resolveNode(
  node: AppNavNodeConfig,
  resourceMap: ReadonlyMap<string, ResourceMetaEntry>,
  can: NavPermissionChecker,
): ResolvedNavItem | null {
  const hidden = typeof node.hidden === 'function' ? node.hidden() : Boolean(node.hidden)
  if (hidden) return null

  let resourceTitle = ''
  let resourceTo: string | undefined
  let resourceIcon: Component | undefined

  if (node.resource) {
    const res = resourceMap.get(node.resource)
    if (!res || !can(res.name, 'list')) return null
    resourceTitle = res.meta.label()
    resourceTo = res.routes.list
    resourceIcon = res.meta.icon
  }

  const children = (node.children ?? [])
    .map((child) => resolveNode(child, resourceMap, can))
    .filter((child): child is ResolvedNavItem => child !== null)

  const hadDeclaredChildren = Boolean(node.children?.length)
  const resolvedTo = node.to ?? resourceTo
  if (hadDeclaredChildren && children.length === 0 && !resolvedTo) {
    return null
  }

  const title = resolveLabel(node.title) || resourceTitle || node.id
  return {
    id: node.id,
    title,
    to: resolvedTo,
    icon: node.icon ?? resourceIcon,
    badge: resolveBadge(node.badge),
    defaultOpen: node.defaultOpen ?? false,
    ...(node.searchable === false ? { searchable: false } : {}),
    matchPaths: node.matchPaths,
    children,
  }
}

/** 将声明式菜单配置树结合 ResourceMeta 注册表与权限裁决器解析为渲染树 */
export function resolveNavigationTree(
  schema: AppNavigationSchema,
  resources: readonly ResourceMetaEntry[],
  can: NavPermissionChecker,
): { groups: ResolvedNavGroup[]; extraRoutes: ResolvedNavItem[] } {
  const resourceMap = new Map<string, ResourceMetaEntry>(
    resources.map((resource) => [resource.name, resource] as const),
  )

  const groups = schema.groups
    .map((group) => {
      const items = group.items
        .map((item) => resolveNode(item, resourceMap, can))
        .filter((item): item is ResolvedNavItem => item !== null)
      const label = resolveLabel(group.label)
      return {
        key: group.key,
        ...(label ? { label } : {}),
        items,
      }
    })
    .filter((group) => group.items.length > 0)

  const extraRoutes = (schema.extraRoutes ?? [])
    .map((item) => resolveNode(item, resourceMap, can))
    .filter((item): item is ResolvedNavItem => item !== null)

  return { groups, extraRoutes }
}

/** 扁平化提取所有可导航叶子路由，并附带所属模块分组元信息供命令面板 ⌘K 展示 */
export function flattenNavLeafItems(
  groups: readonly ResolvedNavGroup[],
  extraRoutes: readonly ResolvedNavItem[] = [],
): NavFlatLeafItem[] {
  const result: NavFlatLeafItem[] = []
  let seq = 0

  const visit = (
    items: readonly ResolvedNavItem[],
    source: 'nav' | 'extra',
    fallbackGroupKey: string,
    fallbackGroupTitle?: string,
    parentId?: string,
    parentTitle?: string,
  ) => {
    for (const item of items) {
      if (item.to && item.searchable !== false) {
        result.push({
          id: item.id,
          title: item.title,
          to: item.to,
          icon: item.icon ?? Folder,
          order: seq++,
          parentTitle,
          groupKey: parentId ?? fallbackGroupKey,
          groupTitle: parentTitle ?? fallbackGroupTitle,
          source,
          badge: item.badge,
          matchPaths: item.matchPaths,
        })
      }
      if (item.children.length > 0) {
        visit(item.children, source, fallbackGroupKey, fallbackGroupTitle, item.id, item.title)
      }
    }
  }

  for (const group of groups) {
    visit(group.items, 'nav', group.key, group.label)
  }
  visit(extraRoutes, 'extra', '__account__')
  return result
}

function normalizeNavPath(target: string): string {
  const withoutHash = target.split('#', 1)[0] ?? target
  const withoutQuery = withoutHash.split('?', 1)[0] ?? withoutHash
  return withoutQuery || '/'
}

export function isNavRouteActive(currentPath: string, targetTo?: string, matchPaths?: readonly string[]): boolean {
  if (!targetTo) return false
  const normalizedCurrent = normalizeNavPath(currentPath)
  const normalizedTarget = normalizeNavPath(targetTo)
  if (normalizedTarget === '/') {
    return normalizedCurrent === '/'
  }
  if (normalizedCurrent === normalizedTarget || normalizedCurrent.startsWith(`${normalizedTarget}/`)) {
    return true
  }
  return Boolean(
    matchPaths?.some((prefix) => {
      const normalizedPrefix = normalizeNavPath(prefix)
      if (normalizedPrefix === '/') {
        return normalizedCurrent === '/'
      }
      return normalizedCurrent === normalizedPrefix || normalizedCurrent.startsWith(`${normalizedPrefix}/`)
    }),
  )
}

export function hasActiveNavDescendant(item: ResolvedNavItem, currentPath: string): boolean {
  if (isNavRouteActive(currentPath, item.to, item.matchPaths)) {
    return true
  }
  return item.children.some((child) => hasActiveNavDescendant(child, currentPath))
}

/** 检索当前路由命中的最精确节点，并返回从根菜单到当前页的完整面包屑轨迹 */
export function findNavBreadcrumbTrail(
  groups: readonly ResolvedNavGroup[],
  extraRoutes: readonly ResolvedNavItem[],
  currentPath: string,
  detailTitle?: string,
): NavBreadcrumbItem[] {
  const normalizedCurrent = normalizeNavPath(currentPath)
  let bestTrail: NavBreadcrumbItem[] = []
  let bestScore = -1
  let bestMatchedPrefixes: string[] = []

  const visit = (items: readonly ResolvedNavItem[], trail: NavBreadcrumbItem[]) => {
    for (const item of items) {
      const nextTrail: NavBreadcrumbItem[] = [...trail, { id: item.id, title: item.title, to: item.to }]
      if (isNavRouteActive(normalizedCurrent, item.to, item.matchPaths)) {
        const normalizedTo = item.to ? normalizeNavPath(item.to) : undefined
        const score = normalizedTo?.length ?? 0
        if (score > bestScore) {
          bestScore = score
          bestTrail = nextTrail
          bestMatchedPrefixes = [
            ...(normalizedTo ? [normalizedTo] : []),
            ...(item.matchPaths?.map(normalizeNavPath) ?? []),
          ]
        }
      }
      if (item.children.length > 0) {
        visit(item.children, nextTrail)
      }
    }
  }

  for (const group of groups) {
    visit(group.items, [])
  }
  visit(extraRoutes, [])

  const isSubPath = bestMatchedPrefixes.some(
    (prefix) => prefix !== '/' && normalizedCurrent !== prefix && normalizedCurrent.startsWith(`${prefix}/`),
  )

  if (detailTitle && isSubPath) {
    return [...bestTrail, { id: `${bestTrail.at(-1)?.id ?? 'page'}__detail`, title: detailTitle }]
  }

  return bestTrail
}

/** 收集当前激活路由所在分支的全部父节点 ID，用于路由切换时自动展开对应分组 */
export function collectActiveAncestorIds(groups: readonly ResolvedNavGroup[], currentPath: string): string[] {
  const ids: string[] = []

  const visit = (items: readonly ResolvedNavItem[]): boolean => {
    let anyActive = false
    for (const item of items) {
      const selfMatched = isNavRouteActive(currentPath, item.to, item.matchPaths)
      const childMatched = item.children.length > 0 && visit(item.children)
      if (childMatched) {
        ids.push(item.id)
      }
      if (selfMatched || childMatched) {
        anyActive = true
      }
    }
    return anyActive
  }

  for (const group of groups) {
    visit(group.items)
  }
  return ids
}
