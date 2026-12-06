<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, Inbox, RefreshCw, RotateCcw, SearchX } from '@lucide/vue'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'
import { useDataTableContext } from '../context'
import { m } from '@/paraglide/messages'

const ctx = useDataTableContext()

const isError = computed(() => ctx.list.query.isError.value)
const hasActiveQuery = computed(() => ctx.list.hasUserFilters.value)

const customEmpty = computed(() => ctx.emptyState?.())
const emptyIcon = computed(() => {
  if (isError.value) return AlertTriangle
  if (hasActiveQuery.value) return SearchX
  return customEmpty.value?.icon ?? Inbox
})
const emptyHeading = computed(() => {
  if (isError.value) return m.table_load_error_title()
  if (hasActiveQuery.value) return m.table_filtered_empty_title()
  return customEmpty.value?.heading || ctx.emptyTitle?.() || m.table_empty_title()
})
const emptyDesc = computed(() => {
  if (isError.value) return ctx.list.query.error.value?.message || m.table_load_error_desc()
  if (hasActiveQuery.value) return m.table_filtered_empty_description()
  return customEmpty.value?.description || ctx.emptyDescription?.() || m.table_empty_description()
})

const resolvedActions = computed<readonly EmptyStateAction[]>(() => {
  if (isError.value) {
    return [
      {
        key: 'retry',
        label: m.actions_retry(),
        icon: RefreshCw,
        variant: 'default',
        onClick: () => ctx.list.refetch(),
      },
    ]
  }
  if (hasActiveQuery.value) {
    return [
      {
        key: 'reset-filters',
        label: m.table_reset_filters(),
        icon: RotateCcw,
        variant: 'outline',
        onClick: () => ctx.list.resetFilters(),
      },
    ]
  }
  return customEmpty.value?.actions ?? []
})
</script>

<template>
  <EmptyState :icon="emptyIcon" :title="emptyHeading" :description="emptyDesc" :actions="resolvedActions" />
</template>
