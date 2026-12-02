<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertTriangle, Inbox, RefreshCw, RotateCcw, SearchX } from '@lucide/vue'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'
import { useDataTableContext } from '../context'

const ctx = useDataTableContext()
const { t } = useI18n()

const isError = computed(() => ctx.list.query.isError.value)
const hasActiveQuery = computed(() => ctx.list.hasUserFilters.value)

const customEmpty = computed(() => ctx.emptyState?.())
const emptyIcon = computed(() => {
  if (isError.value) return AlertTriangle
  if (hasActiveQuery.value) return SearchX
  return customEmpty.value?.icon ?? Inbox
})
const emptyHeading = computed(() => {
  if (isError.value) return t('table.loadErrorTitle')
  if (hasActiveQuery.value) return t('table.filteredEmptyTitle')
  return customEmpty.value?.heading || ctx.emptyTitle?.() || t('table.emptyTitle')
})
const emptyDesc = computed(() => {
  if (isError.value) return ctx.list.query.error.value?.message || t('table.loadErrorDesc')
  if (hasActiveQuery.value) return t('table.filteredEmptyDescription')
  return customEmpty.value?.description || ctx.emptyDescription?.() || t('table.emptyDescription')
})

const resolvedActions = computed<readonly EmptyStateAction[]>(() => {
  if (isError.value) {
    return [
      {
        key: 'retry',
        label: t('actions.retry'),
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
        label: t('table.resetFilters'),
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
