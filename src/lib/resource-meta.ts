import type { Component } from 'vue'
import type { PermissionSubjectName } from '@/types/permission'

export interface GlobalSearchNormalizedItem {
  id: string
  title: string
  subtitle?: string
  to: string
  searchValue: string
}

export interface ResourceGlobalSearchConfig<TItem> {
  groupLabel: () => string
  icon?: Component
  limit?: number
  monoTitle?: boolean
  search: (query: string, limit: number, signal?: AbortSignal) => Promise<readonly TItem[]>
  getTitle: (item: TItem) => string
  getSubtitle?: (item: TItem) => string
  getTo: (item: TItem) => string
  getSearchValue?: (item: TItem) => string
}

export interface NormalizedGlobalSearch {
  groupLabel: () => string
  icon?: Component
  limit?: number
  monoTitle?: boolean
  execute: (query: string, signal?: AbortSignal) => Promise<GlobalSearchNormalizedItem[]>
}

export interface ResourceMetaInput<TSearchItem extends { id: string } = { id: string }> {
  readonly name: Exclude<PermissionSubjectName, 'all'>
  readonly routes: {
    readonly list: string
    readonly show?: (id: string) => string
  }
  readonly meta: {
    readonly icon: Component
    readonly label: () => string
    readonly title: () => string
  }
  readonly globalSearch?: ResourceGlobalSearchConfig<TSearchItem>
}

export interface ResourceMetaEntry {
  readonly name: Exclude<PermissionSubjectName, 'all'>
  readonly routes: {
    readonly list: string
    readonly show?: (id: string) => string
  }
  readonly meta: {
    readonly icon: Component
    readonly label: () => string
    readonly title: () => string
  }
  readonly globalSearch?: NormalizedGlobalSearch
}

/**
 * 定义轻量级领域元信息条目（供侧边栏菜单、面包屑与 ⌘K 全局检索消费，严禁引入表格/表单/Zod 等重 UI 依赖）
 */
export function defineResourceMeta<TSearchItem extends { id: string } = { id: string }>(
  input: ResourceMetaInput<TSearchItem>,
): ResourceMetaEntry {
  const gs = input.globalSearch
  return {
    name: input.name,
    routes: input.routes,
    meta: input.meta,
    ...(gs
      ? {
          globalSearch: {
            groupLabel: gs.groupLabel,
            icon: gs.icon,
            limit: gs.limit,
            monoTitle: gs.monoTitle,
            execute: async (query, signal) => {
              const items = await gs.search(query, gs.limit ?? 4, signal)
              return items.map((item) => {
                const title = gs.getTitle(item)
                const subtitle = gs.getSubtitle?.(item)
                const extraSearch = gs.getSearchValue?.(item) ?? `${title} ${subtitle ?? ''}`
                return {
                  id: item.id,
                  title,
                  subtitle,
                  to: gs.getTo(item),
                  searchValue: `${query} ${extraSearch}`,
                }
              })
            },
          },
        }
      : {}),
  }
}
