import { queryOptions, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import type { FilterValue, ListQueryParams } from '@/lib/api-types'
import { resourceKeys } from './keys'
import type { DataProvider, ResourceRecord } from './types'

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

/**
 * 统一资源列表 TanStack Query v5 queryOptions 工厂。
 */
export function resourceListQueryOptions<TItem extends ResourceRecord>(
  dataProvider: DataProvider,
  resource: string,
  params: ListQueryParams,
) {
  return queryOptions({
    queryKey: resourceKeys.list(resource, params),
    queryFn: ({ signal }) => dataProvider.getList<TItem>(resource, params, signal),
  })
}

/**
 * 统一单条资源详情 TanStack Query v5 queryOptions 工厂（供 useResourceOne 与悬停预取共享）。
 */
export function resourceDetailQueryOptions<TDetail extends ResourceRecord>(
  dataProvider: DataProvider,
  resource: string,
  id: string,
  extra?: { staleTime?: number },
) {
  const queryKey = resourceKeys.detail(resource, id)
  const queryFn = ({ signal }: { signal?: AbortSignal }) =>
    dataProvider.getOne<TDetail>(resource, id, signal)

  return {
    ...queryOptions({
      queryKey,
      queryFn: ({ signal }) => queryFn({ signal }),
      ...(extra?.staleTime !== undefined ? { staleTime: extra.staleTime } : {}),
    }),
    queryKey,
    queryFn,
  }
}

/**
 * 统一关联下拉选项 TanStack Query v5 queryOptions 工厂。
 */
export function resourceSelectQueryOptions<TRecord extends ResourceRecord>(
  dataProvider: DataProvider,
  resource: string,
  filter?: Record<string, FilterValue>,
  pageSize = 100,
) {
  const queryKey = resourceKeys.options(resource, filter)
  const queryFn = ({ signal }: { signal?: AbortSignal }) =>
    dataProvider.getList<TRecord>(
      resource,
      {
        page: 1,
        pageSize,
        filter,
      },
      signal,
    )

  return {
    ...queryOptions({
      queryKey,
      queryFn: ({ signal }) => queryFn({ signal }),
    }),
    queryKey,
    queryFn,
  }
}
