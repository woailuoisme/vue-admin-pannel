import { computed, shallowRef, watch } from 'vue'
import type { FilterValue } from '@/lib/api-types'
import { useDataTableContext } from '../context'
import type { TableFilterConfig } from '../types'
import { cloneFilterMap, countFilterActiveItems, hasNonEmptyFilterValue } from './filter-state'

function clearFilterConfigKeys(
  source: Record<string, FilterValue>,
  filters: readonly TableFilterConfig[],
): Record<string, FilterValue> {
  const next = cloneFilterMap(source)
  for (const filter of filters) {
    if (filter.kind === 'query-builder') {
      for (const constraint of filter.constraints) {
        delete next[constraint.field]
      }
    } else {
      delete next[filter.key]
    }
  }
  return next
}

export function useFilterDraft() {
  const ctx = useDataTableContext()

  const open = shallowRef(false)
  const localInlineOpen = shallowRef(false)
  const inlineOpen = computed({
    get: () => ctx.inlineFilterOpen?.value ?? localInlineOpen.value,
    set: (val: boolean) => {
      if (ctx.setInlineFilterOpen) {
        ctx.setInlineFilterOpen(val)
      } else {
        localInlineOpen.value = val
      }
    },
  })
  const draftFilters = shallowRef<Record<string, FilterValue>>(cloneFilterMap(ctx.list.filters.value))

  watch([open, inlineOpen], ([isOpen, isInlineOpen]) => {
    if (isOpen || isInlineOpen) {
      draftFilters.value = cloneFilterMap(ctx.list.filters.value)
    }
  })

  watch(
    () => ctx.list.filters.value,
    (next) => {
      if (!(open.value || inlineOpen.value) || !ctx.list.deferFilters.value) {
        draftFilters.value = cloneFilterMap(next)
      }
    },
  )

  const allFilters = computed<readonly TableFilterConfig[]>(() => ctx.filters?.() ?? [])

  const layout = computed(() => ctx.filtersLayout?.() ?? 'dropdown')
  const deferFilters = computed(() => ctx.list.deferFilters.value)

  const workingFilters = computed(() => (deferFilters.value ? draftFilters.value : ctx.list.filters.value))

  const activeCount = computed(() => {
    let total = 0
    for (const filter of allFilters.value) {
      total += countFilterActiveItems(filter, ctx.list.filters.value)
    }
    return total
  })

  function setWorkingFilter(key: string, nextValue: FilterValue) {
    if (deferFilters.value) {
      const nextMap = cloneFilterMap(draftFilters.value)
      if (!hasNonEmptyFilterValue(nextValue)) {
        delete nextMap[key]
      } else {
        nextMap[key] = nextValue
      }
      draftFilters.value = nextMap
    } else {
      ctx.list.setFilter(key, nextValue)
    }
  }

  function replaceWorkingFilters(nextMap: Record<string, FilterValue>) {
    if (deferFilters.value) {
      draftFilters.value = cloneFilterMap(nextMap)
    } else {
      ctx.list.applyFilters(nextMap)
    }
  }

  function applyDrafts() {
    ctx.list.applyFilters(draftFilters.value)
    open.value = false
  }

  function resetDrafts() {
    if (deferFilters.value) {
      draftFilters.value = clearFilterConfigKeys(draftFilters.value, allFilters.value)
    } else {
      ctx.list.applyFilters(clearFilterConfigKeys(ctx.list.filters.value, allFilters.value))
    }
  }

  function setDeferFilters(val: boolean) {
    ctx.list.setDeferFilters(val)
  }

  return {
    open,
    inlineOpen,
    inlinePanelId: ctx.inlineFilterPanelId,
    layout,
    allFilters,
    deferFilters,
    workingFilters,
    activeCount,
    setDeferFilters,
    setWorkingFilter,
    replaceWorkingFilters,
    applyDrafts,
    resetDrafts,
  }
}
