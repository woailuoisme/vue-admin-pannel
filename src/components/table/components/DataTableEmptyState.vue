<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertTriangle, Inbox, RefreshCw, RotateCcw } from '@lucide/vue'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'
import { useDataTableContext } from '../context'

const ctx = useDataTableContext()
const { t } = useI18n()

const isError = computed(() => ctx.list.query.isError.value)
const hasActiveQuery = computed(() => {
  if (ctx.list.search.value.trim().length > 0) return true
  return Object.keys(ctx.list.filters.value).length > 0
})

const customEmpty = computed(() => ctx.emptyState?.())
const emptyIcon = computed(() =>
  isError.value ? AlertTriangle : (customEmpty.value?.icon ?? Inbox),
)
const emptyHeading = computed(() =>
  isError.value
    ? t('table.loadErrorTitle')
    : customEmpty.value?.heading || ctx.emptyTitle?.() || t('table.emptyTitle'),
)
const emptyDesc = computed(() =>
  isError.value
    ? ctx.list.query.error.value?.message || t('table.loadErrorDesc')
    : customEmpty.value?.description || ctx.emptyDescription?.() || t('table.emptyDescription'),
)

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
  const baseActions = [...(customEmpty.value?.actions ?? [])]
  if (hasActiveQuery.value) {
    baseActions.push({
      key: 'reset-filters',
      label: t('table.resetFilters'),
      icon: RotateCcw,
      variant: 'outline',
      onClick: () => ctx.list.resetFilters(),
    })
  }
  return baseActions
})
</script>

<template>
  <EmptyState
    :icon="emptyIcon"
    :title="emptyHeading"
    :description="emptyDesc"
    :actions="resolvedActions"
  />
</template>
