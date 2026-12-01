<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { resolveLabel } from '@/lib/layout-grid'
import type { FilterValue } from '@/lib/api-types'
import { useDataTableContext } from '../context'

const ctx = useDataTableContext()
const tabItems = computed(() =>
  (ctx.tabs?.() ?? []).map((tab) => ({
    key: tab.key,
    icon: tab.icon,
    filterKey: tab.filterKey,
    value: tab.value,
    resolvedLabel: resolveLabel(tab.label),
    resolvedBadge: typeof tab.badge === 'function' ? tab.badge() : tab.badge,
  })),
)

const activeTabKey = computed(() => {
  const currentFilters = ctx.list.filters.value
  const matched = tabItems.value.find((tab) => {
    if (!tab.filterKey) return false
    const currentVal = currentFilters[tab.filterKey]
    if (Array.isArray(currentVal)) {
      return currentVal.length === 1 && String(currentVal[0]) === String(tab.value)
    }
    return currentVal !== undefined && String(currentVal) === String(tab.value)
  })
  if (matched) return matched.key
  return tabItems.value.find((tab) => !tab.filterKey)?.key ?? tabItems.value[0]?.key ?? 'all'
})

function onTabSelect(nextKey: string | number) {
  const key = String(nextKey)
  const target = tabItems.value.find((tab) => tab.key === key)
  if (!target) return

  const nextFilters: Record<string, FilterValue> = { ...ctx.list.filters.value }
  for (const tab of tabItems.value) {
    if (tab.filterKey) {
      delete nextFilters[tab.filterKey]
    }
  }
  if (target.filterKey && target.value !== undefined) {
    nextFilters[target.filterKey] = target.value
  }
  ctx.list.applyFilters(nextFilters)
}
</script>

<template>
  <Tabs v-if="tabItems.length > 0" :model-value="activeTabKey" @update:model-value="onTabSelect">
    <TabsList>
      <TabsTrigger v-for="tab in tabItems" :key="tab.key" :value="tab.key">
        <component :is="tab.icon" v-if="tab.icon" data-icon="inline-start" />
        <span>{{ tab.resolvedLabel }}</span>
        <Badge
          v-if="tab.resolvedBadge !== undefined"
          variant="secondary"
          class="h-4 px-1.5 text-xs"
        >
          {{ tab.resolvedBadge }}
        </Badge>
      </TabsTrigger>
    </TabsList>
  </Tabs>
</template>
