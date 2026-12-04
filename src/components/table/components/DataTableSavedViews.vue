<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { ColumnSort } from '@tanstack/vue-table'
import { Bookmark, Check, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import type { FilterValue } from '@/lib/api-types'
import { useDataTableContext } from '../context'
import { normalizeFilterMap } from '../filters/filter-state'
import type { TableSavedView } from '../types'

const ctx = useDataTableContext()
const { t } = useI18n()

const open = shallowRef(false)
const draftName = shallowRef('')

const savedViews = computed(() => ctx.list.savedViews.value)

function buildSnapshotKey(snapshot: {
  search: string
  filters: Record<string, FilterValue>
  sorting: readonly ColumnSort[]
  grouping: readonly string[]
  groupsOnly: boolean
}) {
  return JSON.stringify({
    search: snapshot.search,
    filters: normalizeFilterMap(snapshot.filters),
    sorting: snapshot.sorting,
    grouping: snapshot.grouping,
    groupsOnly: snapshot.groupsOnly,
  })
}

const currentSnapshotKey = computed(() =>
  buildSnapshotKey({
    search: ctx.list.search.value,
    filters: ctx.list.filters.value,
    sorting: ctx.list.sorting.value,
    grouping: ctx.list.grouping.value,
    groupsOnly: ctx.list.groupsOnly.value,
  }),
)

const activeViewIds = computed(() => {
  const key = currentSnapshotKey.value
  const ids = new Set<string>()
  for (const view of savedViews.value) {
    if (buildSnapshotKey(view) === key) ids.add(view.id)
  }
  return ids
})

function handleApplyView(view: TableSavedView) {
  ctx.list.applySavedView(view.id)
  open.value = false
}

function handleSaveView() {
  const saved = ctx.list.saveCurrentView(draftName.value)
  if (!saved) return
  draftName.value = ''
  notify.success(t('table.savedViews.savedToast', { name: saved.name }))
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button type="button" variant="outline" size="sm" data-slot="saved-views-trigger">
        <Bookmark data-icon="inline-start" />
        <span>{{ t('table.savedViews.label') }}</span>
        <Badge v-if="savedViews.length > 0" variant="secondary" class="tabular-nums">
          {{ savedViews.length }}
        </Badge>
      </Button>
    </PopoverTrigger>

    <PopoverContent align="end" class="w-72 p-3" data-slot="saved-views-popover">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium">{{ t('table.savedViews.title') }}</span>
          <span v-if="savedViews.length > 0" class="text-xs text-muted-foreground tabular-nums">
            {{ savedViews.length }}
          </span>
        </div>

        <Separator />

        <div v-if="savedViews.length > 0" class="flex max-h-52 flex-col gap-1 overflow-y-auto">
          <div v-for="view in savedViews" :key="view.id" class="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-8 min-w-0 flex-1 justify-start px-2 font-normal"
              @click="handleApplyView(view)"
            >
              <Check v-if="activeViewIds.has(view.id)" data-icon="inline-start" class="text-primary" />
              <Check v-else data-icon="inline-start" class="opacity-0" aria-hidden="true" />
              <span class="truncate">{{ view.name }}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              class="shrink-0 text-muted-foreground hover:text-destructive"
              :aria-label="t('table.savedViews.deleteAria', { name: view.name })"
              @click="ctx.list.deleteSavedView(view.id)"
            >
              <Trash2 />
            </Button>
          </div>
        </div>

        <p v-else class="py-2 text-center text-xs text-muted-foreground">
          {{ t('table.savedViews.empty') }}
        </p>

        <Separator />

        <form class="flex items-center gap-2" @submit.prevent="handleSaveView">
          <Input
            v-model="draftName"
            :placeholder="t('table.savedViews.namePlaceholder')"
            class="h-8 min-w-0 flex-1 text-xs"
          />
          <Button type="submit" size="sm" :disabled="!draftName.trim()">
            <Plus data-icon="inline-start" />
            {{ t('table.savedViews.saveAction') }}
          </Button>
        </form>
      </div>
    </PopoverContent>
  </Popover>
</template>
