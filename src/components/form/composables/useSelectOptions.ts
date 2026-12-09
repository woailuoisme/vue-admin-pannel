import {
  computed,
  onScopeDispose,
  onWatcherCleanup,
  shallowReadonly,
  shallowRef,
  watch,
  type MaybeRefOrGetter,
  toValue,
} from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { Check, X } from '@lucide/vue'
import { resolveLabel, resolveReactiveOpt } from '@/lib/reactive'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption } from '../types'
import { m } from '@/paraglide/messages'

export interface UseSelectOptionsInput {
  options?: MaybeRefOrGetter<ReactiveOpt<readonly SelectOption[], FormValues> | undefined>
  asyncOptions?: MaybeRefOrGetter<AsyncOptionsFetcher<FormValues> | undefined>
  values?: MaybeRefOrGetter<FormValues>
  boolean?: MaybeRefOrGetter<boolean | undefined>
  trueLabel?: MaybeRefOrGetter<string | (() => string) | undefined>
  falseLabel?: MaybeRefOrGetter<string | (() => string) | undefined>
  booleanIcons?: MaybeRefOrGetter<boolean | undefined>
  searchQuery?: MaybeRefOrGetter<string>
  debounceMs?: MaybeRefOrGetter<number | undefined>
}

/**
 * 统一封装同步/响应式/布尔/异步远程选项解析，供 Select、Combobox、Radio、ToggleButtons、CheckboxList 复用。
 */
export function useSelectOptions(input: UseSelectOptionsInput) {
  const asyncItems = shallowRef<readonly SelectOption[]>([])
  const loading = shallowRef(false)
  let activeController: AbortController | null = null

  function abortInFlight() {
    if (activeController) {
      activeController.abort()
      activeController = null
    }
  }

  onScopeDispose(abortInFlight)

  async function runFetch(query: string) {
    const fetcher = toValue(input.asyncOptions)
    if (!fetcher) return
    abortInFlight()
    const controller = new AbortController()
    activeController = controller
    loading.value = true
    try {
      const vals = toValue(input.values) ?? {}
      const result = await fetcher(query, vals, controller.signal)
      if (!controller.signal.aborted) {
        asyncItems.value = result
      }
    } catch {
      if (!controller.signal.aborted) {
        asyncItems.value = []
      }
    } finally {
      if (activeController === controller) {
        activeController = null
        loading.value = false
      }
    }
  }

  const fetchDebouncer = useDebouncer(
    (query: string) => {
      void runFetch(query)
    },
    () => ({ wait: Math.max(0, toValue(input.debounceMs) ?? 200) }),
  )

  watch(
    [() => toValue(input.asyncOptions), () => toValue(input.searchQuery) ?? ''],
    ([fetcher, q], [prevFetcher]) => {
      onWatcherCleanup(abortInFlight)
      if (!fetcher) {
        fetchDebouncer.cancel()
        return
      }
      const isInitialOrFetcherChange = fetcher !== prevFetcher
      const delay = toValue(input.debounceMs) ?? 200
      if (delay <= 0 || (isInitialOrFetcherChange && q.length === 0)) {
        fetchDebouncer.cancel()
        void runFetch(q)
        return
      }
      fetchDebouncer.maybeExecute(q)
    },
    { immediate: true },
  )

  const resolvedOptions = computed<readonly SelectOption[]>(() => {
    if (toValue(input.boolean)) {
      const yesLabel = resolveLabel(toValue(input.trueLabel)) || m.table_ternary_yes()
      const noLabel = resolveLabel(toValue(input.falseLabel)) || m.table_ternary_no()
      const showIcons = Boolean(toValue(input.booleanIcons))
      return [
        { label: yesLabel, value: 'true', ...(showIcons ? { icon: Check } : {}) },
        { label: noLabel, value: 'false', ...(showIcons ? { icon: X } : {}) },
      ]
    }
    if (toValue(input.asyncOptions)) {
      return asyncItems.value
    }
    const syncSource = toValue(input.options)
    if (!syncSource) return []
    const vals = typeof syncSource === 'function' ? (toValue(input.values) ?? {}) : {}
    return resolveReactiveOpt(syncSource, vals)
  })

  return {
    options: resolvedOptions,
    loading: shallowReadonly(loading),
    refetch: () => runFetch(toValue(input.searchQuery) ?? ''),
  }
}
