<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, watch } from 'vue'
import { Plus } from '@lucide/vue'
import { compact, countBy } from 'es-toolkit/array'
import { isEqual } from 'es-toolkit/predicate'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { resolveLabel } from '@/lib/reactive'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { KeyValueFieldConfig } from '../types'
import { tryUseFormSchemaContext } from '../useFormSchema'
import SortableItemActions from '../sortable/SortableItemActions.vue'
import SortableItemRow from '../sortable/SortableItemRow.vue'
import SortableListContainer from '../sortable/SortableListContainer.vue'
import { moveArrayItem, reorderArrayItem } from '../sortable/sortable-utils'
import { toKeyValueRecord } from './string-record'

interface KeyValueEntryRow {
  rowId: number
  key: string
  value: string
}

const {
  id,
  labelId = undefined,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  labelId?: string
  config: KeyValueFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<Record<string, string>>({ default: () => ({}) })

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const formCtx = tryUseFormSchemaContext()

let nextRowId = 1
const rows = shallowRef<readonly KeyValueEntryRow[]>([])
let isInternalCommit = false
let lastCommittedRecord: Record<string, string> = {}

function objectToRows(record: Record<string, string>): KeyValueEntryRow[] {
  return Object.entries(record).map(([k, v]) => ({
    rowId: nextRowId++,
    key: k,
    value: v,
  }))
}

function rowsToObject(list: readonly KeyValueEntryRow[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const row of list) {
    const k = row.key.trim()
    if (k) {
      result[k] = row.value
    }
  }
  return result
}

function isSameRecord(currentList: readonly KeyValueEntryRow[], external: Record<string, string>): boolean {
  return isEqual(rowsToObject(currentList), external)
}

watch(
  () => modelValue.value,
  (external) => {
    const normalized = toKeyValueRecord(external) ?? {}
    if (isInternalCommit && isEqual(normalized, lastCommittedRecord)) {
      isInternalCommit = false
      return
    }
    isInternalCommit = false
    if (computeDuplicateKeys(rows.value).size === 0 && isSameRecord(rows.value, normalized)) {
      return
    }
    rows.value = objectToRows(normalized)
    formCtx?.setKeyValueDuplicate(config.name, false)
  },
  { immediate: true },
)

const isReorderable = computed(() => Boolean(config.reorderable))

function computeDuplicateKeys(list: readonly KeyValueEntryRow[]): Set<string> {
  const counts = countBy(compact(list.map((row) => row.key.trim())), (key) => key)
  return new Set(
    Object.entries(counts)
      .filter(([, count]) => count > 1)
      .map(([key]) => key),
  )
}

const duplicateKeys = computed(() => computeDuplicateKeys(rows.value))

onScopeDispose(() => {
  formCtx?.setKeyValueDuplicate(config.name, false)
})

const canEditKeys = computed(() => !disabled && config.editableKeys !== false)
const canEditValues = computed(() => !disabled && config.editableValues !== false)
const canAdd = computed(() => !disabled && config.addable !== false)
const canDelete = computed(() => !disabled && config.deletable !== false)

const keyHeader = computed(() => resolveLabel(config.keyLabel) || t('infolist.keyHeader'))
const valueHeader = computed(() => resolveLabel(config.valueLabel) || t('infolist.valueHeader'))
const keyPlaceholderText = computed(() => resolveLabel(config.keyPlaceholder))
const valuePlaceholderText = computed(() => resolveLabel(config.valuePlaceholder))
const addButtonLabel = computed(() => resolveLabel(config.addLabel) || t('form.addRow'))

function commitRows(nextRows: readonly KeyValueEntryRow[], commitBlur = false) {
  rows.value = nextRows
  const nextRecord = rowsToObject(nextRows)
  lastCommittedRecord = nextRecord
  isInternalCommit = true
  modelValue.value = nextRecord
  void nextTick(() => {
    isInternalCommit = false
  })
  formCtx?.setKeyValueDuplicate(config.name, computeDuplicateKeys(nextRows).size > 0)
  if (commitBlur) {
    emit('blur')
  }
}

function addRow() {
  if (!canAdd.value) return
  rows.value = [...rows.value, { rowId: nextRowId++, key: '', value: '' }]
}

function removeRow(idx: number) {
  if (!canDelete.value) return
  commitRows(
    rows.value.filter((_, i) => i !== idx),
    true,
  )
}

function moveRow(idx: number, delta: -1 | 1) {
  if (disabled) return
  const next = moveArrayItem(rows.value, idx, delta)
  if (next) commitRows(next, true)
}

function reorderRows(fromIndex: number, toIndex: number) {
  if (disabled || !isReorderable.value) return
  const next = reorderArrayItem(rows.value, fromIndex, toIndex)
  if (next) commitRows(next, true)
}

function updateRow(idx: number, field: 'key' | 'value', val: string | number) {
  const current = rows.value[idx]
  if (!current) return
  const next = [...rows.value]
  next[idx] = { ...current, [field]: String(val) }
  commitRows(next)
}
</script>

<template>
  <div
    :id="id"
    role="group"
    tabindex="-1"
    :aria-labelledby="labelId"
    :aria-invalid="invalid || (!formCtx && duplicateKeys.size > 0) ? true : undefined"
    class="flex flex-col gap-2 focus:outline-none"
  >
    <div class="overflow-hidden rounded-lg border bg-card">
      <div
        class="hidden items-center gap-2 border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground sm:flex"
      >
        <span v-if="isReorderable" class="w-6 shrink-0" aria-hidden="true" />
        <div class="grid min-w-0 flex-1 grid-cols-2 gap-2">
          <span>{{ keyHeader }}</span>
          <span>{{ valueHeader }}</span>
        </div>
        <span v-if="canDelete || isReorderable" class="w-20 shrink-0" aria-hidden="true" />
      </div>

      <EmptyState v-if="rows.length === 0" :description="t('table.emptyTitle')" class="border-0 py-6" />

      <SortableListContainer
        v-else
        :reorderable="isReorderable"
        :disabled="disabled"
        class="gap-0 divide-y"
        @reorder="reorderRows"
      >
        <SortableItemRow
          v-for="(row, idx) in rows"
          :key="row.rowId"
          :item-id="String(row.rowId)"
          :index="idx"
          :can-drag="isReorderable"
          :drag-disabled="disabled"
          variant="attachment-row"
          class="px-3 py-2"
        >
          <div class="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              :model-value="row.key"
              :disabled="!canEditKeys"
              :placeholder="keyPlaceholderText"
              :aria-label="keyHeader"
              :aria-invalid="duplicateKeys.has(row.key.trim()) ? true : undefined"
              @update:model-value="(val) => updateRow(idx, 'key', val)"
              @blur="emit('blur')"
            />
            <Input
              :model-value="row.value"
              :disabled="!canEditValues"
              :placeholder="valuePlaceholderText"
              :aria-label="valueHeader"
              @update:model-value="(val) => updateRow(idx, 'value', val)"
              @blur="emit('blur')"
            />
          </div>

          <template v-if="canDelete || isReorderable" #actions>
            <SortableItemActions
              :index="idx"
              :total="rows.length"
              :reorderable="isReorderable"
              :can-delete="canDelete"
              :disabled="disabled"
              @move-up="moveRow(idx, -1)"
              @move-down="moveRow(idx, 1)"
              @remove="removeRow(idx)"
            />
          </template>
        </SortableItemRow>
      </SortableListContainer>
    </div>

    <FieldError v-if="!formCtx && duplicateKeys.size > 0">
      {{ t('form.duplicateKeyError') }}
    </FieldError>

    <div v-if="canAdd">
      <Button type="button" variant="outline" size="sm" @click="addRow">
        <Plus data-icon="inline-start" />
        {{ addButtonLabel }}
      </Button>
    </div>
  </div>
</template>
