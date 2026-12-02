import { computed, onScopeDispose, toValue, type MaybeRefOrGetter } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import type { FilterValue } from '@/lib/api-types'
import { resourceDetailQueryOptions, resourceSelectQueryOptions } from '../queries'
import type { ResourceRecord } from '../types'
import { useDataProvider } from './useResourceContext'

export interface UseResourceOneOptions {
  resource: MaybeRefOrGetter<string>
  id: MaybeRefOrGetter<string | null | undefined>
  enabled?: MaybeRefOrGetter<boolean>
  delayMs?: number
  minDurationMs?: number
}

/** 获取单条资源详情，并内建防闪烁延迟骨架屏状态 */
export function useResourceOne<TDetail extends ResourceRecord>(options: UseResourceOneOptions) {
  const dataProvider = useDataProvider()

  const resolvedResource = computed(() => toValue(options.resource))
  const resolvedId = computed(() => toValue(options.id) ?? null)
  const isEnabled = computed(() => {
    if (!resolvedId.value) return false
    return options.enabled === undefined ? true : Boolean(toValue(options.enabled))
  })

  const detailOpts = computed(() =>
    resourceDetailQueryOptions<TDetail>(dataProvider, resolvedResource.value, resolvedId.value ?? ''),
  )

  const query = useQuery({
    queryKey: computed(() => detailOpts.value.queryKey),
    queryFn: (ctx) => {
      const fn = detailOpts.value.queryFn
      if (typeof fn !== 'function') {
        throw new Error('Missing detail queryFn')
      }
      return fn(ctx)
    },
    enabled: isEnabled,
  })

  const showSkeleton = useDelayedLoading(() => query.isPending.value, {
    delayMs: options.delayMs ?? 150,
    minDurationMs: options.minDurationMs ?? 250,
  })

  return {
    query,
    data: query.data,
    isError: query.isError,
    error: query.error,
    showSkeleton,
    refetch: query.refetch,
  }
}

export interface UseResourceSelectOptions {
  resource: MaybeRefOrGetter<string>
  filter?: MaybeRefOrGetter<Record<string, FilterValue> | undefined>
  pageSize?: number
  enabled?: MaybeRefOrGetter<boolean>
}

/** 获取外键/下拉关联选项列表（对标 Refine useSelect） */
export function useResourceSelect<TRecord extends ResourceRecord>(options: UseResourceSelectOptions) {
  const dataProvider = useDataProvider()

  const selectOpts = computed(() =>
    resourceSelectQueryOptions<TRecord>(
      dataProvider,
      toValue(options.resource),
      toValue(options.filter),
      options.pageSize ?? 100,
    ),
  )

  const query = useQuery({
    queryKey: computed(() => selectOpts.value.queryKey),
    queryFn: (ctx) => {
      const fn = selectOpts.value.queryFn
      if (typeof fn !== 'function') {
        throw new Error('Missing select queryFn')
      }
      return fn(ctx)
    },
    ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
  })

  const items = computed<TRecord[]>(() => query.data.value?.items ?? [])
  const isPending = computed(() => query.isPending.value)

  return {
    items,
    isPending,
    query,
  }
}

/** 列表行悬停预取单条详情缓存（基于 Vue Pacer useDebouncer 与共享 queryOptions） */
export function useResourcePrefetch(resource: string, waitMs = 80) {
  const dataProvider = useDataProvider()
  const queryClient = useQueryClient()

  const debouncer = useDebouncer(
    (id: string) => {
      if (!id) return
      void queryClient.prefetchQuery(resourceDetailQueryOptions(dataProvider, resource, id, { staleTime: 15_000 }))
    },
    { wait: waitMs },
  )

  onScopeDispose(() => {
    debouncer.cancel()
  })

  return {
    prefetch: (id: string) => debouncer.maybeExecute(id),
    cancel: () => debouncer.cancel(),
  }
}
