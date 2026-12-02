import { computed, readonly, toValue, type MaybeRefOrGetter } from 'vue'
import { useStorage } from '@vueuse/core'
import type {
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  ColumnVisibilityState,
  GroupingState,
} from '@tanstack/vue-table'
import type { TableDensity, TableSavedView, TableViewMode } from '../types'

export interface TablePreferencesState {
  columnVisibility: ColumnVisibilityState
  columnOrder: ColumnOrderState
  columnSizing: ColumnSizingState
  columnPinning: ColumnPinningState
  density: TableDensity
  deferFilters: boolean
  viewMode: TableViewMode
  striped: boolean
  grouping: GroupingState
  groupsOnly: boolean
  savedViews: TableSavedView[]
}

export interface UseTablePreferencesOptions {
  resource: string
  defaultColumnVisibility?: MaybeRefOrGetter<ColumnVisibilityState>
  defaultColumnOrder?: readonly string[]
  defaultColumnPinning?: ColumnPinningState
  defaultDensity?: TableDensity
  defaultDeferFilters?: boolean
  defaultViewMode?: TableViewMode
  defaultStriped?: boolean
  defaultGrouping?: GroupingState
  defaultGroupsOnly?: boolean
}

function clonePinning(pinning?: ColumnPinningState): ColumnPinningState {
  return {
    start: pinning?.start ? [...pinning.start] : [],
    end: pinning?.end ? [...pinning.end] : [],
  }
}

export function useTablePreferences(options: UseTablePreferencesOptions) {
  const storageKey = `vue-admin:table:v3:${options.resource}`
  const defaultOrder = options.defaultColumnOrder ? [...options.defaultColumnOrder] : []
  const defaultPinning: ColumnPinningState = options.defaultColumnPinning
    ? clonePinning(options.defaultColumnPinning)
    : { start: ['select'], end: ['actions'] }
  const initialVisibility = options.defaultColumnVisibility ? { ...toValue(options.defaultColumnVisibility) } : {}

  const storage = useStorage<TablePreferencesState>(
    storageKey,
    {
      columnVisibility: initialVisibility,
      columnOrder: defaultOrder,
      columnSizing: {},
      columnPinning: clonePinning(defaultPinning),
      density: options.defaultDensity ?? 'default',
      deferFilters: options.defaultDeferFilters ?? true,
      viewMode: options.defaultViewMode ?? 'table',
      striped: options.defaultStriped ?? false,
      grouping: options.defaultGrouping ? [...options.defaultGrouping] : [],
      groupsOnly: options.defaultGroupsOnly ?? false,
      savedViews: [],
    },
    undefined,
    { mergeDefaults: true, flush: 'sync', listenToStorageChanges: false },
  )

  const columnVisibility = computed(() => storage.value.columnVisibility)
  const columnOrder = computed(() => storage.value.columnOrder)
  const columnSizing = computed(() => storage.value.columnSizing)
  const columnPinning = computed(() => storage.value.columnPinning)
  const density = computed(() => storage.value.density)
  const deferFilters = computed(() => storage.value.deferFilters)
  const viewMode = computed(() => storage.value.viewMode)
  const striped = computed(() => storage.value.striped)
  const grouping = computed(() => storage.value.grouping)
  const groupsOnly = computed(() => storage.value.groupsOnly)
  const savedViews = computed(() => storage.value.savedViews ?? [])

  function setColumnVisibility(next: ColumnVisibilityState) {
    storage.value = { ...storage.value, columnVisibility: { ...next } }
  }

  function setColumnOrder(next: ColumnOrderState) {
    storage.value = { ...storage.value, columnOrder: [...next] }
  }

  function setColumnSizing(next: ColumnSizingState) {
    storage.value = { ...storage.value, columnSizing: { ...next } }
  }

  function setColumnPinning(next: ColumnPinningState) {
    storage.value = {
      ...storage.value,
      columnPinning: clonePinning(next),
    }
  }

  function moveColumnOrder(columnId: string, direction: 'up' | 'down', reorderableIds: readonly string[]) {
    const base =
      storage.value.columnOrder.length > 0
        ? storage.value.columnOrder.filter((id) => reorderableIds.includes(id))
        : [...reorderableIds]

    for (const id of reorderableIds) {
      if (!base.includes(id)) {
        base.push(id)
      }
    }

    const index = base.indexOf(columnId)
    if (index === -1) return

    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= base.length) return

    const next = [...base]
    const currentItem = next[index]!
    next[index] = next[targetIndex]!
    next[targetIndex] = currentItem
    setColumnOrder(next)
  }

  function setDensity(next: TableDensity) {
    storage.value = { ...storage.value, density: next }
  }

  function setDeferFilters(next: boolean) {
    storage.value = { ...storage.value, deferFilters: next }
  }

  function setViewMode(next: TableViewMode) {
    storage.value = { ...storage.value, viewMode: next }
  }

  function setStriped(next: boolean) {
    storage.value = { ...storage.value, striped: next }
  }

  function setGrouping(next: GroupingState) {
    storage.value = { ...storage.value, grouping: [...next] }
  }

  function setGroupsOnly(next: boolean) {
    storage.value = { ...storage.value, groupsOnly: next }
  }

  function saveView(view: TableSavedView) {
    const existing = storage.value.savedViews ?? []
    const normalizedName = view.name.trim().toLowerCase()
    const idx = existing.findIndex((item) => item.id === view.id || item.name.trim().toLowerCase() === normalizedName)
    const next = idx >= 0 ? existing.map((item, i) => (i === idx ? view : item)) : [...existing, view]
    storage.value = { ...storage.value, savedViews: next }
  }

  function deleteView(id: string) {
    const existing = storage.value.savedViews ?? []
    storage.value = {
      ...storage.value,
      savedViews: existing.filter((item) => item.id !== id),
    }
  }

  function resetColumns() {
    const resetVisibility = options.defaultColumnVisibility ? { ...toValue(options.defaultColumnVisibility) } : {}
    storage.value = {
      ...storage.value,
      columnVisibility: resetVisibility,
      columnOrder: [...defaultOrder],
      columnSizing: {},
      columnPinning: clonePinning(defaultPinning),
    }
  }

  return {
    preferences: readonly(storage),
    columnVisibility,
    columnOrder,
    columnSizing,
    columnPinning,
    density,
    deferFilters,
    viewMode,
    striped,
    grouping,
    groupsOnly,
    savedViews,
    setColumnVisibility,
    setColumnOrder,
    setColumnSizing,
    setColumnPinning,
    moveColumnOrder,
    setDensity,
    setDeferFilters,
    setViewMode,
    setStriped,
    setGrouping,
    setGroupsOnly,
    saveView,
    deleteView,
    resetColumns,
  }
}
