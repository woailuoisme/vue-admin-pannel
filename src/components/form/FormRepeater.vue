<script setup lang="ts" generic="TItem extends FormValues = FormValues">
import { computed, onScopeDispose, watch, type HTMLAttributes } from 'vue'
import { cloneDeep } from 'es-toolkit/object'
import { ChevronDown, ChevronRight, Plus } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cn } from 'cn'
import { resolveFormFieldErrors } from '@/lib/form-errors'
import { resolveGridColumnsClass, resolveSpanClass, type LayoutColumnSpan } from '@/lib/layout-grid'
import { useKeyedCollapsibleItems } from './composables/useKeyedCollapsibleItems'
import { useListFieldItems } from './composables/useListFieldItems'
import SortableItemActions from './sortable/SortableItemActions.vue'
import SortableItemRow from './sortable/SortableItemRow.vue'
import SortableListContainer from './sortable/SortableListContainer.vue'
import type { FormValues } from './types'
import { useAppFormContext } from './useAppForm'
import { matchesFieldPath } from './zod-meta'
import { m } from '@/paraglide/messages'

const {
  name,
  defaultItem,
  label = undefined,
  description = undefined,
  hint = undefined,
  required = undefined,
  itemLabel = undefined,
  addLabel = undefined,
  minItems = 0,
  maxItems = undefined,
  columns = 1,
  compact = false,
  reorderable = true,
  collapsible = false,
  collapsed = false,
  cloneable = false,
  distinct = undefined,
  disabled = false,
  span = undefined,
  class: className = undefined,
} = defineProps<{
  name: string
  defaultItem: () => TItem
  label?: string
  description?: string
  hint?: string
  required?: boolean
  itemLabel?: string | ((index: number, item: TItem) => string)
  addLabel?: string
  minItems?: number
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  compact?: boolean
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  distinct?: string
  disabled?: boolean
  span?: LayoutColumnSpan
  class?: HTMLAttributes['class']
}>()

const ctx = useAppFormContext()
const isDisabled = computed(() => disabled || ctx.operation.value === 'view')
const isRequired = computed(() =>
  required !== undefined ? required : matchesFieldPath(ctx.requiredFieldPaths.value, name),
)

const rawItems = computed<TItem[]>(() => {
  const val = ctx.getFieldValue(name)
  return Array.isArray(val) ? (val as TItem[]) : []
})

function commitItems(next: TItem[]) {
  ctx.setFieldValue(name, next)
}

const { getKey, insertKey, removeKey, moveKey, reorderKeys, clearCollapseState, toggleCollapse, isCollapsed } =
  useKeyedCollapsibleItems<TItem>({
    keyPrefix: () => name,
    items: rawItems,
    isCollapsible: () => collapsible,
    defaultCollapsed: () => collapsed,
  })

const { canAddItem, insertItem, removeItem, cloneItem, moveItem, reorderItems } = useListFieldItems<TItem>({
  items: rawItems,
  commit: commitItems,
  minItems: () => minItems,
  maxItems: () => maxItems,
  reorderable: () => reorderable,
  disabled: isDisabled,
  onRemove: clearCollapseState,
})

function validateDistinct(): boolean {
  ctx.clearStructureErrors(name)
  if (!distinct) return true
  const seen = new Map<string, number>()
  let valid = true
  rawItems.value.forEach((item, idx) => {
    const val = item?.[distinct]
    if (val === undefined || val === null || val === '') return
    const key = String(val)
    if (seen.has(key)) {
      ctx.setStructureError(`${name}[${idx}].${distinct}`, m.form_distinct_field_error())
      valid = false
    } else {
      seen.set(key, idx)
    }
  })
  return valid
}

if (distinct) {
  const unregister = ctx.registerValidator(name, validateDistinct)
  watch(rawItems, () => ctx.clearStructureErrors(name), { deep: true })
  onScopeDispose(unregister)
}

function resolveItemTitle(idx: number, item: TItem): string {
  if (typeof itemLabel === 'function') return itemLabel(idx, item)
  if (typeof itemLabel === 'string' && itemLabel) return `${itemLabel} #${idx + 1}`
  return `#${idx + 1}`
}

function resolveRepeaterErrors(metaErrors: readonly unknown[], isTouched: boolean, isFieldDirty: boolean) {
  return resolveFormFieldErrors({
    fieldName: name,
    metaErrors,
    isTouched,
    isSubmitted: ctx.isSubmitted.value,
    isFieldDirty,
    validateOn: ctx.validateOn,
    validatedFieldPaths: ctx.validatedFieldPaths.value,
    serverErrors: ctx.serverErrors.value,
    structureErrors: ctx.structureErrors.value,
    matchesPath: matchesFieldPath,
  })
}

function handleAdd() {
  const nextIndex = rawItems.value.length
  if (insertItem(cloneDeep(defaultItem()))) {
    insertKey(nextIndex)
  }
}

function handleClone(idx: number, onBlur: () => void) {
  if (cloneItem(idx, (item) => cloneDeep(item))) {
    insertKey(idx + 1)
    onBlur()
  }
}

function handleRemove(idx: number, onBlur: () => void) {
  if (removeItem(idx)) {
    removeKey(idx)
    onBlur()
  }
}

function handleMove(idx: number, delta: -1 | 1, onBlur: () => void) {
  if (moveItem(idx, delta)) {
    moveKey(idx, delta)
    onBlur()
  }
}

function handleReorder(from: number, to: number, onBlur: () => void) {
  if (reorderItems(from, to)) {
    reorderKeys(from, to)
    onBlur()
  }
}
</script>

<template>
  <ctx.form.Field :name="name" mode="array">
    <template #default="{ field }">
      <template
        v-for="errors in [
          resolveRepeaterErrors(field.state.meta.errors, field.state.meta.isTouched, field.state.meta.isDirty),
        ]"
        :key="'errors'"
      >
        <Field
          :data-invalid="errors.length > 0 ? 'true' : undefined"
          :data-disabled="isDisabled ? 'true' : undefined"
          :class="cn('flex flex-col gap-2', resolveSpanClass(span), className)"
        >
          <div v-if="label || hint" class="flex items-center justify-between gap-2">
            <FieldLabel v-if="label" class="gap-1">
              <span>{{ label }}</span>
              <span v-if="isRequired" class="text-destructive" aria-hidden="true">*</span>
            </FieldLabel>
            <span v-if="hint" class="text-xs text-muted-foreground">{{ hint }}</span>
          </div>

          <SortableListContainer
            :reorderable="reorderable"
            :disabled="isDisabled"
            @reorder="(from, to) => handleReorder(from, to, field.handleBlur)"
          >
            <SortableItemRow
              v-for="(item, idx) in rawItems"
              :key="getKey(item, idx)"
              :item-id="getKey(item, idx)"
              :index="idx"
              :can-drag="reorderable"
              :drag-disabled="isDisabled"
              :variant="compact ? 'compact-rail' : 'header-card'"
            >
              <template v-if="!compact" #header>
                <button
                  v-if="collapsible"
                  type="button"
                  class="flex min-w-0 items-center gap-1.5 text-left text-sm font-medium hover:text-foreground/80"
                  @click="toggleCollapse(item)"
                >
                  <ChevronRight v-if="isCollapsed(item)" class="size-4 shrink-0" />
                  <ChevronDown v-else class="size-4 shrink-0" />
                  <span class="truncate">{{ resolveItemTitle(idx, item) }}</span>
                </button>
                <span v-else class="truncate text-sm font-medium">{{ resolveItemTitle(idx, item) }}</span>
              </template>

              <template v-if="!isDisabled" #actions>
                <SortableItemActions
                  :index="idx"
                  :total="rawItems.length"
                  :reorderable="reorderable"
                  :cloneable="cloneable"
                  :can-clone="canAddItem"
                  :can-delete="rawItems.length > minItems"
                  :disabled="isDisabled"
                  :vertical="compact"
                  @move-up="handleMove(idx, -1, field.handleBlur)"
                  @move-down="handleMove(idx, 1, field.handleBlur)"
                  @clone="handleClone(idx, field.handleBlur)"
                  @remove="handleRemove(idx, field.handleBlur)"
                />
              </template>

              <div
                v-if="!isCollapsed(item)"
                :class="cn(!compact && 'mt-3', 'grid gap-3', resolveGridColumnsClass(columns, 'container'))"
              >
                <slot
                  name="item"
                  :item="item"
                  :index="idx"
                  :prefix="`${name}[${idx}]`"
                  :field-name="(child: string) => `${name}[${idx}].${child}`"
                  :disabled="isDisabled"
                />
              </div>
            </SortableItemRow>
          </SortableListContainer>

          <div v-if="!isDisabled" class="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" :disabled="!canAddItem" @click="handleAdd">
              <Plus data-icon="inline-start" />
              {{ addLabel ?? m.form_add_item() }}
            </Button>
          </div>

          <FieldDescription v-if="description">{{ description }}</FieldDescription>
          <FieldError v-if="errors.length > 0" :errors="errors" />
        </Field>
      </template>
    </template>
  </ctx.form.Field>
</template>
