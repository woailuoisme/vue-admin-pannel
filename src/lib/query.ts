import { queryOptions, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import type { FilterValue, ListQueryParams, PaginatedResponse } from '@/lib/api-types'

/**
 * 安全获取 TanStack QueryClient；在未挂载 VueQueryPlugin 的轻量宿主/单元测试中返回 null。
 */
export function tryUseQueryClient(): QueryClient | null {
  try {
    return useQueryClient()
  } catch {
    return null
  }
}

export interface ResourceKeysFactory {
  readonly all: readonly [string]
  readonly lists: readonly [string, 'list']
  readonly list: (params: ListQueryParams) => readonly [string, 'list', ListQueryParams]
  readonly detail: (id: string) => readonly [string, 'detail', string]
  readonly options: (
    filter?: Record<string, FilterValue>,
    pageSize?: number,
  ) => readonly [string, 'options', { filter: Record<string, FilterValue>; pageSize: number }]
}

/**
 * 生成标准化 `[domain, ...]` 根级 Query Key 工厂，确保列表缓存、乐观回滚与全局实时刷新前缀一致。
 */
export function createResourceKeys<TName extends string>(name: TName): ResourceKeysFactory {
  return {
    all: [name] as const,
    lists: [name, 'list'] as const,
    list: (params: ListQueryParams) => [name, 'list', params] as const,
    detail: (id: string) => [name, 'detail', id] as const,
    options: (filter?: Record<string, FilterValue>, pageSize = 100) =>
      [name, 'options', { filter: filter ?? {}, pageSize }] as const,
  }
}

export interface SelectQueryInput {
  filter?: Record<string, FilterValue>
  pageSize?: number
  enabled?: MaybeRefOrGetter<boolean>
}

/**
 * 创建关联下拉标准 `queryOptions`（统一纳入 `pageSize` 进缓存键并支持响应性 `enabled`）。
 */
export function createSelectQueryOptions<TItem>(
  keys: ResourceKeysFactory,
  fetcher: (params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<TItem>>,
  input?: SelectQueryInput,
) {
  const pageSize = input?.pageSize ?? 100
  return queryOptions({
    queryKey: keys.options(input?.filter, pageSize),
    queryFn: ({ signal }) => fetcher({ page: 1, pageSize, filter: input?.filter }, signal),
    select: (res) => res.items,
    staleTime: 60_000,
    ...(input?.enabled !== undefined ? { enabled: () => Boolean(toValue(input.enabled)) } : {}),
  })
}
