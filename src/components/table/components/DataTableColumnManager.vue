<script setup lang="ts">
import { computed, useId } from 'vue'
import { ArrowDown, ArrowUp, Columns3 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { useDataTableContext } from '../context'
import { resolveColumnLabel } from '../utils/summary'
import { m } from '@/paraglide/messages'

const ctx = useDataTableContext()
const baseId = useId()
const pinActionsId = useId()

const SYSTEM_COLUMN_IDS = new Set(['select', 'actions', '__index__'])

const manageableColumns = computed(() => {
  const leafCols = ctx.list.table.getAllLeafColumns().filter((col) => !SYSTEM_COLUMN_IDS.has(col.id))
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
        {{ m.table_columns() }}
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-64">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-medium">{{ m.table_column_manager_title() }}</span>
          <Button variant="ghost" size="xs" @click="ctx.list.resetColumns()">
            {{ m.table_reset_columns() }}
          </Button>
        </div>
        <Separator />
        <FieldGroup class="gap-1">
          <div
            v-for="(column, index) in manageableColumns"
            :key="column.id"
            class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted/60"
          >
            <Field orientation="horizontal" class="min-w-0 flex-1 gap-2">
              <Checkbox
                :id="`${baseId}-${column.id}`"
                :model-value="column.getIsVisible()"
                :disabled="!column.getCanHide()"
                @update:model-value="(val) => column.toggleVisibility(Boolean(val))"
              />
              <FieldLabel :for="`${baseId}-${column.id}`" class="cursor-pointer truncate text-sm font-normal">
                {{ resolveColumnLabel(column) }}
              </FieldLabel>
            </Field>
            <div class="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-xs"
                :disabled="index === 0"
                :aria-label="m.table_move_up()"
                @click="ctx.list.moveColumnOrder(column.id, 'up', manageableColumnIds)"
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                :disabled="index === manageableColumns.length - 1"
                :aria-label="m.table_move_down()"
                @click="ctx.list.moveColumnOrder(column.id, 'down', manageableColumnIds)"
              >
                <ArrowDown />
              </Button>
            </div>
          </div>
        </FieldGroup>
        <template v-if="actionsColumnRef?.getCanPin()">
          <Separator />
          <FieldGroup>
            <Field orientation="horizontal" class="justify-between gap-2">
              <FieldLabel :for="pinActionsId" class="cursor-pointer text-sm font-normal">
                {{ m.table_pin_actions() }}
              </FieldLabel>
              <Switch
                :id="pinActionsId"
                :model-value="isActionsPinnedEnd"
                :aria-label="m.table_pin_actions()"
                @update:model-value="togglePinActionsEnd"
              />
            </Field>
          </FieldGroup>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
