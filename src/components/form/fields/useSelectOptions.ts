import { computed, onScopeDispose, shallowRef, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { Check, X } from '@lucide/vue'
import { resolveLabel, resolveReactiveOpt } from '@/lib/layout-grid'
import { i18n } from '@/locales'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption } from '../types'

export interface UseSelectOptionsInput {
  options?: MaybeRefOrGetter<ReactiveOpt<readonly SelectOption[], FormValues> | undefined>
  asyncOptions?: MaybeRefOrGetter<AsyncOptionsFetcher<FormValues> | undefined>
  values?: MaybeRefOrGetter<FormValues>
  boolean?: MaybeRefOrGetter<boolean | undefined>
  trueLabel?: MaybeRefOrGetter<string | (() => string) | undefined>
  falseLabel?: MaybeRefOrGetter<string | (() => string) | undefined>
  booleanIcons?: boolean
  searchQuery?: MaybeRefOrGetter<string>
  debounceMs?: number
}

/**
 * 统一封装同步/响应式/布尔/异步远程选项解析，供 Select、Combobox、Radio、ToggleButtons、CheckboxList 复用。
 */
export function useSelectOptions(input: UseSelectOptionsInput) {
  const asyncItems = shallowRef<readonly SelectOption[]>([])
  const loading = shallowRef(false)
  let activeController: AbortController | null = null
  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  function cleanupPending() {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    if (activeController) {
      activeController.abort()
      activeController = null
    }
  }

  onScopeDispose(cleanupPending)

  async function runFetch(query: string) {
    const fetcher = toValue(input.asyncOptions)
    if (!fetcher) return
    if (activeController) activeController.abort()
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

  watch(
    [
      () => toValue(input.asyncOptions),
      () => toValue(input.searchQuery) ?? '',
      () => toValue(input.values),
    ],
    ([fetcher, q]) => {
      if (!fetcher) return
      cleanupPending()
      const delay = input.debounceMs ?? 200
      if (delay <= 0) {
        void runFetch(q)
      } else {
        debounceTimer = setTimeout(() => {
          debounceTimer = null
          void runFetch(q)
        }, delay)
      }
    },
    { immediate: true },
  )

  const resolvedOptions = computed<readonly SelectOption[]>(() => {
    if (toValue(input.boolean)) {
      const yesLabel = resolveLabel(toValue(input.trueLabel)) || i18n.global.t('table.ternary.yes')
      const noLabel = resolveLabel(toValue(input.falseLabel)) || i18n.global.t('table.ternary.no')
      return [
        { label: yesLabel, value: 'true', ...(input.booleanIcons ? { icon: Check } : {}) },
        { label: noLabel, value: 'false', ...(input.booleanIcons ? { icon: X } : {}) },
      ]
    }
    if (toValue(input.asyncOptions)) {
      return asyncItems.value
    }
    const syncSource = toValue(input.options)
    if (!syncSource) return []
    const vals = toValue(input.values) ?? {}
    return resolveReactiveOpt(syncSource, vals)
  })

  return {
    options: resolvedOptions,
    loading,
    refetch: () => runFetch(toValue(input.searchQuery) ?? ''),
  }
}
