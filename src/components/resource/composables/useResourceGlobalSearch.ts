import { onScopeDispose, shallowReadonly, shallowRef, watch, type Component, type ShallowRef } from 'vue'
import { useAsyncDebouncer } from '@tanstack/vue-pacer'
import type { ResourceRecord } from '../types'
import { useCan, useDataProvider, useResourceRegistry } from './useResourceContext'

export interface GlobalSearchItemResult {
  id: string
  title: string
  subtitle?: string
  to: string
  searchValue: string
  monoTitle?: boolean
}

export interface GlobalSearchGroupResult {
  resource: string
  label: string
  icon: Component
  items: GlobalSearchItemResult[]
}

/**
 * 基于 Resource 注册表自动聚合可检索资源，结合 Vue Pacer useAsyncDebouncer + AbortController 实现 ⌘K 并行检索
 */
export function useResourceGlobalSearch() {
  const resources = useResourceRegistry()
  const dataProvider = useDataProvider()
  const { can } = useCan()

  const keyword = shallowRef('')
  const groups = shallowRef<GlobalSearchGroupResult[]>([])
  let activeController: AbortController | null = null

  function abortInFlight() {
    if (activeController) {
      activeController.abort()
      activeController = null
    }
  }

  const searchDebouncer = useAsyncDebouncer(
    async (query: string) => {
      const q = query.trim()
      if (!q) {
        groups.value = []
        return []
      }

      const searchable = resources.filter((res) => Boolean(res.globalSearch) && can(res.name, 'list'))
      if (searchable.length === 0) {
        groups.value = []
        return []
      }

      abortInFlight()
      const controller = new AbortController()
      activeController = controller

      try {
        const settled = await Promise.allSettled(
          searchable.map(async (res) => {
            const cfg = res.globalSearch!
            const resData = await dataProvider.getList<ResourceRecord>(
              res.name,
              { page: 1, pageSize: cfg.limit ?? 4, search: q },
              controller.signal,
            )
            return { res, cfg, items: resData.items }
          }),
        )

        if (controller.signal.aborted) {
          return []
        }

        const fulfilled = settled
          .filter(
            (
              entry,
            ): entry is PromiseFulfilledResult<{
              res: (typeof searchable)[number]
              cfg: NonNullable<(typeof searchable)[number]['globalSearch']>
              items: ResourceRecord[]
            }> => entry.status === 'fulfilled',
          )
          .map((entry) => entry.value)

        if (fulfilled.length === 0) {
          groups.value = []
          return []
        }

        groups.value = fulfilled
          .filter(({ items }) => items.length > 0)
          .map(({ res, cfg, items }) => ({
            resource: res.name,
            label: cfg.groupLabel(),
            icon: cfg.icon ?? res.meta.icon,
            items: items.map((item) => {
              const title = cfg.getTitle(item)
              const subtitle = cfg.getSubtitle?.(item)
              const extraSearch = cfg.getSearchValue?.(item) ?? `${title} ${subtitle ?? ''}`
              return {
                id: item.id,
                title,
                subtitle,
                to: cfg.getTo(item),
                monoTitle: cfg.monoTitle,
                searchValue: `${q} ${extraSearch}`,
              }
            }),
          }))
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return []
        }
        groups.value = []
      } finally {
        if (activeController === controller) {
          activeController = null
        }
      }

      return groups.value
    },
    { wait: 180 },
    (state) => ({
      isPending: state.isPending,
      isExecuting: state.isExecuting,
    }),
  )

  watch(keyword, (next) => {
    if (!next.trim()) {
      searchDebouncer.cancel()
      abortInFlight()
      groups.value = []
      return
    }
    void searchDebouncer.maybeExecute(next).catch(() => {})
  })

  function resetSearch() {
    searchDebouncer.cancel()
    abortInFlight()
    keyword.value = ''
    groups.value = []
  }

  onScopeDispose(() => {
    searchDebouncer.cancel()
    abortInFlight()
  })

  return {
    keyword,
    groups: shallowReadonly(groups) as Readonly<ShallowRef<readonly GlobalSearchGroupResult[]>>,
    state: searchDebouncer.state,
    resetSearch,
  }
}
