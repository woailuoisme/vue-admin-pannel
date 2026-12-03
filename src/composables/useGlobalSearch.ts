import {
  getCurrentInstance,
  inject,
  onScopeDispose,
  shallowReadonly,
  shallowRef,
  watch,
  type Component,
  type ShallowRef,
} from 'vue'
import { ABILITY_TOKEN } from '@casl/vue'
import { useAsyncDebouncer } from '@tanstack/vue-pacer'
import type { GlobalSearchNormalizedItem, ResourceMetaEntry } from '@/lib/resource-meta'
import { appAbility, checkAbilityCan } from '@/plugins/casl'
import { appResources } from '@/resources'
import type { AppAbility, PermissionSubjectName } from '@/types/permission'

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

export interface UseGlobalSearchOptions {
  resources?: readonly ResourceMetaEntry[]
  canList?: (subject: string) => boolean
}

/**
 * 基于轻量 ResourceMeta 注册表与 CASL 权限自动聚合可检索域，结合 Vue Pacer + AbortController 实现 ⌘K 并行检索
 */
export function useGlobalSearch(options: UseGlobalSearchOptions = {}) {
  const resources = options.resources ?? appResources
  const ability = (getCurrentInstance() ? inject<AppAbility | null>(ABILITY_TOKEN, null) : null) ?? appAbility
  const canList =
    options.canList ?? ((subject: string) => checkAbilityCan(ability, 'list', subject as PermissionSubjectName))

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

      const searchable = resources.filter((res) => Boolean(res.globalSearch) && canList(res.name))
      if (searchable.length === 0) {
        groups.value = []
        return []
      }

      abortInFlight()
      const controller = new AbortController()
      activeController = controller

      const settled = await Promise.allSettled(
        searchable.map(async (res) => {
          const cfg = res.globalSearch!
          const items = await cfg.execute(q, controller.signal)
          return { res, cfg, items }
        }),
      )

      try {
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
              items: GlobalSearchNormalizedItem[]
            }> => entry.status === 'fulfilled',
          )
          .map((entry) => entry.value)

        groups.value = fulfilled
          .filter(({ items }) => items.length > 0)
          .map(({ res, cfg, items }) => ({
            resource: res.name,
            label: cfg.groupLabel(),
            icon: cfg.icon ?? res.meta.icon,
            items: items.map((item) => ({
              ...item,
              monoTitle: cfg.monoTitle,
            })),
          }))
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
