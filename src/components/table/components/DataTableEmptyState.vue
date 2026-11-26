<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Inbox, RotateCcw } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { useDataTableContext } from '../context'

const ctx = useDataTableContext()
const { t } = useI18n()

const hasActiveQuery = computed(() => {
  if (ctx.list.search.value.trim().length > 0) return true
  return Object.keys(ctx.list.filters.value).length > 0
})

const customEmpty = computed(() => ctx.emptyState?.())
const emptyIcon = computed(() => customEmpty.value?.icon ?? Inbox)
const emptyHeading = computed(
  () => customEmpty.value?.heading || ctx.emptyTitle?.() || t('table.emptyTitle'),
)
const emptyDesc = computed(
  () => customEmpty.value?.description || ctx.emptyDescription?.() || t('table.emptyDescription'),
)
const emptyActions = computed(() => customEmpty.value?.actions ?? [])
</script>

<template>
  <Empty>
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <component :is="emptyIcon" />
      </EmptyMedia>
      <EmptyTitle>{{ emptyHeading }}</EmptyTitle>
      <EmptyDescription>{{ emptyDesc }}</EmptyDescription>
    </EmptyHeader>

    <div class="flex flex-wrap items-center justify-center gap-2">
      <Button
        v-for="act in emptyActions"
        :key="act.key"
        :variant="act.variant ?? 'default'"
        size="sm"
        @click="act.onClick"
      >
        <component :is="act.icon" v-if="act.icon" data-icon="inline-start" />
        {{ act.label }}
      </Button>

      <Button v-if="hasActiveQuery" variant="outline" size="sm" @click="ctx.list.resetFilters()">
        <RotateCcw data-icon="inline-start" />
        {{ t('table.resetFilters') }}
      </Button>
    </div>
  </Empty>
</template>
