<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Columns3 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { useDataTableContext } from '../context'
import { resolveColumnLabel } from '../utils/summary'

const ctx = useDataTableContext()
const { t } = useI18n()

const manageableColumns = computed(() => {
  const leafCols = ctx.list.table.getAllLeafColumns().filter((col) => col.id !== 'select' && col.id !== 'actions')
  const order = ctx.list.columnOrder.value
  if (order.length === 0) {
    return leafCols
  }
  const indexMap = new Map(order.map((id, idx) => [id, idx]))
  return leafCols.toSorted((a, b) => {
    const ia = indexMap.get(a.id) ?? Number.MAX_SAFE_INTEGER
    const ib = indexMap.get(b.id) ?? Number.MAX_SAFE_INTEGER
    return ia - ib
  })
})

const manageableColumnIds = computed(() => manageableColumns.value.map((col) => col.id))
const actionsColumnRef = computed(() => ctx.list.table.getColumn('actions'))
const isActionsPinnedEnd = computed(() => actionsColumnRef.value?.getIsPinned() === 'end')

function togglePinActionsEnd(pinned: boolean) {
  actionsColumnRef.value?.pin(pinned ? 'end' : false)
}
</script>

<template>
  <Popover v-if="manageableColumns.length > 0">
    <PopoverTrigger as-child>
      <Button variant="outline" size="sm">
        <Columns3 data-icon="inline-start" />
        {{ t('table.columns') }}
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-64">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-medium">{{ t('table.columnManagerTitle') }}</span>
          <Button variant="ghost" size="xs" @click="ctx.list.resetColumns()">
            {{ t('table.resetColumns') }}
          </Button>
        </div>
        <Separator />
        <div class="flex flex-col gap-1">
          <div
            v-for="(column, index) in manageableColumns"
            :key="column.id"
            class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted/60"
          >
            <label class="flex flex-1 cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                :model-value="column.getIsVisible()"
                :disabled="!column.getCanHide()"
                @update:model-value="(val) => column.toggleVisibility(Boolean(val))"
              />
              <span class="truncate">{{ resolveColumnLabel(column) }}</span>
            </label>
            <div class="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-xs"
                :disabled="index === 0"
                :aria-label="t('table.moveUp')"
                @click="ctx.list.moveColumnOrder(column.id, 'up', manageableColumnIds)"
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                :disabled="index === manageableColumns.length - 1"
                :aria-label="t('table.moveDown')"
                @click="ctx.list.moveColumnOrder(column.id, 'down', manageableColumnIds)"
              >
                <ArrowDown />
              </Button>
            </div>
          </div>
        </div>
        <template v-if="actionsColumnRef?.getCanPin()">
          <Separator />
          <label class="flex cursor-pointer items-center justify-between gap-2 text-sm">
            <span>{{ t('table.pinActions') }}</span>
            <Switch
              :model-value="isActionsPinnedEnd"
              :aria-label="t('table.pinActions')"
              @update:model-value="togglePinActionsEnd"
            />
          </label>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
