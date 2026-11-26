import type { FilterValue, ListQueryParams } from '@/lib/api-types'

/**
 * 统一规范 TanStack Query 缓存键工厂（兼容 `[resource, 'list', params]` 与 `[resource, 'detail', id]` 约定）
 */
export const resourceKeys = {
  all: (resource: string) => [resource] as const,
  lists: (resource: string) => [resource, 'list'] as const,
  list: (resource: string, params: ListQueryParams) => [resource, 'list', params] as const,
  details: (resource: string) => [resource, 'detail'] as const,
  detail: (resource: string, id: string) => [resource, 'detail', id] as const,
  options: (resource: string, filter?: Record<string, FilterValue>) =>
    filter ? ([resource, 'options', filter] as const) : ([resource, 'options'] as const),
}
