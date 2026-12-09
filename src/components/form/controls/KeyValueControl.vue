<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { Plus } from '@lucide/vue'
import { mapValues } from 'es-toolkit/object'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import SortableItemActions from '../sortable/SortableItemActions.vue'
import SortableItemRow from '../sortable/SortableItemRow.vue'
import SortableListContainer from '../sortable/SortableListContainer.vue'
import { moveArrayItem, reorderArrayItem } from '../sortable/sortable-utils'
import { tryUseAppFormContext } from '../useAppForm'
import { m } from '@/paraglide/messages'

interface KeyValueEntry {
  id: string
  key: string
  value: string
}

let nextKvRowSeq = 0
function createRowId(): string {
  return `kv-${++nextKvRowSeq}`
}

function normalizeRecord(val: unknown): Record<string, string> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return {}
  return mapValues(val as Record<string, unknown>, (v) => (v == null ? '' : String(v))) as Record<string, string>
}

const {
  id = undefined,
  keyLabel = undefined,
  valueLabel = undefined,
  keyPlaceholder = undefined,
  valuePlaceholder = undefined,
  addLabel = undefined,
  editableKeys = true,
  editableValues = true,
  addable = true,
  deletable = true,
  reorderable = false,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  keyLabel?: string
  valueLabel?: string
  keyPlaceholder?: string
  valuePlaceholder?: string
  addLabel?: string
  editableKeys?: boolean
  editableValues?: boolean
  addable?: boolean
  deletable?: boolean
  reorderable?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseAppFormContext()
const validatorId = useId()
const rows = shallowRef<KeyValueEntry[]>([])

const hasDuplicateKeys = computed(() => {
  const seen = new Set<string>()
  for (const row of rows.value) {
    const k = row.key.trim()
    if (!k) continue
    if (seen.has(k)) return true
    seen.add(k)
  }
  return false
})

if (formCtx) {
  const unregister = formCtx.registerValidator(validatorId, () => !hasDuplicateKeys.value)
  onScopeDispose(unregister)
}

watch(
  () => modelValue.value,
  (next) => {
    const rec = normalizeRecord(next)
    const currentNonEmpty = Object.fromEntries(rows.value.filter((r) => r.key.trim()).map((r) => [r.key, r.value]))
    const hasPendingDraft = rows.value.some((r) => !r.key.trim()) || hasDuplicateKeys.value
    const sameKeys =
      Object.keys(rec).length === Object.keys(currentNonEmpty).length &&
      Object.entries(rec).every(([k, v]) => currentNonEmpty[k] === v)
    if (!sameKeys && !hasPendingDraft) {
      rows.value = Object.entries(rec).map(([key, value]) => ({ id: createRowId(), key, value }))
    }
  },
  { immediate: true, deep: true },
)

const hasEmptyRow = computed(() => rows.value.some((r) => !r.key.trim() && !r.value.trim()))

function commitRows(nextRows: KeyValueEntry[]) {
  rows.value = nextRows
  const record: Record<string, string> = {}
  for (const row of nextRows) {
    const k = row.key.trim()
    if (k) {
      record[k] = row.value
    }
  }
  modelValue.value = record
  emit('blur')
}

function addRow() {
  if (disabled || !addable || hasEmptyRow.value) return
  rows.value = [...rows.value, { id: createRowId(), key: '', value: '' }]
}

function updateRow(idx: number, patch: Partial<KeyValueEntry>) {
  const next = rows.value.map((row, i) => (i === idx ? { ...row, ...patch } : row))
  commitRows(next)
}

function removeRow(idx: number) {
  if (disabled || !deletable) return
  commitRows(rows.value.filter((_, i) => i !== idx))
}

function moveRow(idx: number, delta: -1 | 1) {
  if (disabled || !reorderable) return
  const next = moveArrayItem(rows.value, idx, delta)
  if (next) commitRows(next)
}

function handleReorder(from: number, to: number) {
  if (disabled || !reorderable) return
  const next = reorderArrayItem(rows.value, from, to)
  if (next) commitRows(next)
}
</script>

<template>
  <div :id="id" :aria-invalid="invalid ? true : undefined" class="flex flex-col gap-2">
    <div
      v-if="keyLabel || valueLabel"
      class="grid grid-cols-[1fr_1fr_auto] gap-2 px-1 text-xs font-medium text-muted-foreground"
    >
      <span>{{ keyLabel }}</span>
      <span>{{ valueLabel }}</span>
      <span class="w-8" />
    </div>

    <SortableListContainer
      :reorderable="reorderable && !disabled"
      :disabled="disabled"
      class="gap-2"
      @reorder="handleReorder"
    >
      <SortableItemRow
        v-for="(row, idx) in rows"
        :key="row.id"
        :item-id="row.id"
        :index="idx"
        :can-drag="reorderable && !disabled"
        :drag-disabled="disabled"
        variant="attachment-row"
      >
        <div class="flex items-center gap-2">
          <Input
            :model-value="row.key"
            :disabled="disabled || !editableKeys"
            :placeholder="keyPlaceholder ?? 'Key'"
            class="h-8 flex-1"
            @update:model-value="(v) => updateRow(idx, { key: String(v) })"
          />
          <Input
            :model-value="row.value"
            :disabled="disabled || !editableValues"
            :placeholder="valuePlaceholder ?? 'Value'"
            class="h-8 flex-1"
            @update:model-value="(v) => updateRow(idx, { value: String(v) })"
          />
        </div>

        <template v-if="(deletable || reorderable) && !disabled" #actions>
          <SortableItemActions
            :index="idx"
            :total="rows.length"
            :reorderable="reorderable"
            :can-delete="deletable"
            :disabled="disabled"
            @move-up="moveRow(idx, -1)"
            @move-down="moveRow(idx, 1)"
            @remove="removeRow(idx)"
          />
        </template>
      </SortableItemRow>
    </SortableListContainer>

    <div v-if="addable && !disabled">
      <Button type="button" variant="outline" size="sm" @click="addRow">
        <Plus data-icon="inline-start" />
        {{ addLabel ?? m.form_add_row() }}
      </Button>
    </div>

    <FieldError v-if="hasDuplicateKeys" :errors="[{ message: m.form_duplicate_key_error() }]" />
  </div>
</template>
