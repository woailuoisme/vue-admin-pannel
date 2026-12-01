<script setup lang="ts">
import { Check, RotateCcw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/layout-grid'
import { cn } from 'cn'
import { RenderContent } from '../components/RenderContent'
import type { TableFilterConfig } from '../types'
import { isSelectFilter, isTernaryFilter } from './filter-state'
import TableQueryBuilder from './TableQueryBuilder.vue'
import TableSelectFilter from './TableSelectFilter.vue'
import TableTernaryFilter from './TableTernaryFilter.vue'

const { inline = false, hideFooter = false } = defineProps<{
  filters: readonly TableFilterConfig[]
  workingFilters: Record<string, FilterValue>
  deferFilters: boolean
  inline?: boolean
  hideFooter?: boolean
}>()

const emit = defineEmits<{
  'update:deferFilters': [next: boolean]
  'update:filter': [key: string, value: FilterValue]
  'replace:filters': [next: Record<string, FilterValue>]
  reset: []
  apply: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="flex flex-col gap-3">
    <div
      :class="
        cn(
          inline
            ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
            : 'flex max-h-96 flex-col gap-4 overflow-y-auto pr-1',
        )
      "
    >
      <template v-for="filter in filters" :key="filter.key">
        <TableSelectFilter
          v-if="isSelectFilter(filter)"
          :filter="filter"
          :model-value="workingFilters[filter.key]"
          @update:model-value="(val) => emit('update:filter', filter.key, val)"
        />

        <TableTernaryFilter
          v-else-if="isTernaryFilter(filter)"
          :filter="filter"
          :model-value="workingFilters[filter.key]"
          @update:model-value="(val) => emit('update:filter', filter.key, val)"
        />

        <TableQueryBuilder
          v-else-if="filter.kind === 'query-builder'"
          :class="inline ? 'sm:col-span-2 lg:col-span-3' : undefined"
          :filter="filter"
          :working-filters="workingFilters"
          @update:filters="(next) => emit('replace:filters', next)"
        />

        <div v-else-if="filter.kind === 'custom'" class="flex flex-col gap-2">
          <span class="text-xs font-medium text-muted-foreground">{{
            resolveLabel(filter.label)
          }}</span>
          <RenderContent
            :content="
              filter.render({
                value: workingFilters[filter.key],
                setValue: (val) => emit('update:filter', filter.key, val),
              })
            "
          />
        </div>
      </template>
    </div>

    <template v-if="!hideFooter">
      <Separator />

      <div class="flex flex-wrap items-center justify-between gap-2">
        <label class="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <Switch
            :model-value="deferFilters"
            @update:model-value="(val) => emit('update:deferFilters', Boolean(val))"
          />
          <span>{{ t('table.deferFilters') }}</span>
        </label>

        <div class="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" @click="emit('reset')">
            <RotateCcw data-icon="inline-start" />
            {{ t('table.resetFilters') }}
          </Button>
          <Button v-if="deferFilters" type="button" size="sm" @click="emit('apply')">
            <Check data-icon="inline-start" />
            {{ t('table.applyFilters') }}
          </Button>
        </div>
      </div>
    </template>
  </div>
</template>
