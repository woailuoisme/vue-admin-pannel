<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { cloneDeep } from 'es-toolkit/object'
import { ChevronDown, ChevronRight, Plus } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cn } from 'cn'
import { resolveFormFieldErrors } from '@/lib/form-errors'
import { resolveGridColumnsClass, resolveSpanClass, type LayoutColumnSpan } from '@/lib/layout-grid'
import { useKeyedCollapsibleItems } from './composables/useKeyedCollapsibleItems'
import { useListFieldItems } from './composables/useListFieldItems'
import SortableItemActions from './sortable/SortableItemActions.vue'
import SortableItemRow from './sortable/SortableItemRow.vue'
import SortableListContainer from './sortable/SortableListContainer.vue'
import type { FormBlockDef, FormBlockItem } from './types'
import { useAppFormContext } from './useAppForm'
import { matchesFieldPath } from './zod-meta'
import { m } from '@/paraglide/messages'

const {
  name,
  blocks,
  label = undefined,
  description = undefined,
  required = undefined,
  addLabel = undefined,
  minItems = 0,
  maxItems = undefined,
  columns = 1,
  reorderable = true,
  collapsible = false,
  collapsed = false,
  cloneable = false,
  disabled = false,
  span = undefined,
  class: className = undefined,
} = defineProps<{
  name: string
  blocks: readonly FormBlockDef[]
  label?: string
  description?: string
  required?: boolean
  addLabel?: string
  minItems?: number
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  disabled?: boolean
  span?: LayoutColumnSpan
  class?: HTMLAttributes['class']
}>()

const ctx = useAppFormContext()
const isDisabled = computed(() => disabled || ctx.operation.value === 'view')
const isRequired = computed(() =>
  required !== undefined ? required : matchesFieldPath(ctx.requiredFieldPaths.value, name),
)

const items = computed<FormBlockItem[]>(() => {
  const val = ctx.getFieldValue(name)
  return Array.isArray(val) ? (val as FormBlockItem[]) : []
})

const blockMap = computed(() => new Map(blocks.map((b) => [b.type, b])))

function countBlockType(type: string): number {
  return items.value.filter((item) => item.type === type).length
}

function canAddBlock(def: FormBlockDef): boolean {
  if (isDisabled.value) return false
  if (def.maxItems !== undefined && countBlockType(def.type) >= def.maxItems) return false
  return maxItems === undefined || items.value.length < maxItems
}

const { getKey, insertKey, removeKey, moveKey, reorderKeys, clearCollapseState, toggleCollapse, isCollapsed } =
  useKeyedCollapsibleItems<FormBlockItem>({
    keyPrefix: () => name,
    items,
    isCollapsible: () => collapsible,
    defaultCollapsed: () => collapsed,
  })

const { canAddItem, insertItem, removeItem, cloneItem, moveItem, reorderItems } = useListFieldItems<FormBlockItem>({
  items,
  commit: (next) => ctx.setFieldValue(name, next),
  minItems: () => minItems,
  maxItems: () => maxItems,
  reorderable: () => reorderable,
  disabled: isDisabled,
  onRemove: clearCollapseState,
})

function resolveBlockErrors(metaErrors: readonly unknown[], isTouched: boolean, isFieldDirty: boolean) {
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

function addBlock(def: FormBlockDef, onBlur: () => void) {
  if (!canAddBlock(def)) return
  const nextIndex = items.value.length
  if (
    insertItem({
      type: def.type,
      data: cloneDeep(def.defaultData?.() ?? {}),
    })
  ) {
    insertKey(nextIndex)
    onBlur()
  }
}

function handleClone(idx: number, onBlur: () => void) {
  const cloned = cloneItem(idx, (item) => {
    const def = blockMap.value.get(item.type)
    if (def && !canAddBlock(def)) return null
    return cloneDeep(item)
  })
  if (cloned) {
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
          resolveBlockErrors(field.state.meta.errors, field.state.meta.isTouched, field.state.meta.isDirty),
        ]"
        :key="'errors'"
      >
        <Field
          :data-invalid="errors.length > 0 ? 'true' : undefined"
          :data-disabled="isDisabled ? 'true' : undefined"
          :class="cn('flex flex-col gap-2', resolveSpanClass(span), className)"
        >
          <FieldLabel v-if="label" class="gap-1">
            <span>{{ label }}</span>
            <span v-if="isRequired" class="text-destructive" aria-hidden="true">*</span>
          </FieldLabel>

          <SortableListContainer
            :reorderable="reorderable"
            :disabled="isDisabled"
            @reorder="(from, to) => handleReorder(from, to, field.handleBlur)"
          >
            <SortableItemRow
              v-for="(item, idx) in items"
              :key="getKey(item, idx)"
              :item-id="getKey(item, idx)"
              :index="idx"
              :can-drag="reorderable"
              :drag-disabled="isDisabled"
              variant="header-card"
            >
              <template #header>
                <button
                  v-if="collapsible"
                  type="button"
                  class="flex min-w-0 items-center gap-1.5 text-left text-sm font-medium hover:text-foreground/80"
                  @click="toggleCollapse(item)"
                >
                  <ChevronRight v-if="isCollapsed(item)" class="size-4 shrink-0" />
                  <ChevronDown v-else class="size-4 shrink-0" />
                  <Badge variant="secondary" class="gap-1">
                    <component
                      :is="blockMap.get(item.type)?.icon"
                      v-if="blockMap.get(item.type)?.icon"
                      data-icon="inline-start"
                    />
                    {{ blockMap.get(item.type)?.label ?? item.type }}
                  </Badge>
                  <span class="text-xs text-muted-foreground">#{{ idx + 1 }}</span>
                </button>
                <template v-else>
                  <Badge variant="secondary" class="gap-1">
                    <component
                      :is="blockMap.get(item.type)?.icon"
                      v-if="blockMap.get(item.type)?.icon"
                      data-icon="inline-start"
                    />
                    {{ blockMap.get(item.type)?.label ?? item.type }}
                  </Badge>
                  <span class="text-xs text-muted-foreground">#{{ idx + 1 }}</span>
                </template>
              </template>

              <template v-if="!isDisabled" #actions>
                <SortableItemActions
                  :index="idx"
                  :total="items.length"
                  :reorderable="reorderable"
                  :cloneable="cloneable"
                  :can-clone="canAddItem"
                  :can-delete="items.length > minItems"
                  :disabled="isDisabled"
                  @move-up="handleMove(idx, -1, field.handleBlur)"
                  @move-down="handleMove(idx, 1, field.handleBlur)"
                  @clone="handleClone(idx, field.handleBlur)"
                  @remove="handleRemove(idx, field.handleBlur)"
                />
              </template>

              <div
                v-if="!isCollapsed(item)"
                :class="cn('mt-3 grid gap-3', resolveGridColumnsClass(columns, 'container'))"
              >
                <slot
                  v-if="$slots[`block-${item.type}`]"
                  :name="`block-${item.type}`"
                  :item="item"
                  :index="idx"
                  :type="item.type"
                  :prefix="`${name}[${idx}].data`"
                  :field-name="(child: string) => `${name}[${idx}].data.${child}`"
                  :disabled="isDisabled"
                />
                <slot
                  v-else
                  name="block"
                  :item="item"
                  :index="idx"
                  :type="item.type"
                  :prefix="`${name}[${idx}].data`"
                  :field-name="(child: string) => `${name}[${idx}].data.${child}`"
                  :disabled="isDisabled"
                />
              </div>
            </SortableItemRow>
          </SortableListContainer>

          <div v-if="!isDisabled">
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button type="button" variant="outline" size="sm" :disabled="!canAddItem">
                  <Plus data-icon="inline-start" />
                  {{ addLabel ?? m.form_add_block() }}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    v-for="def in blocks"
                    :key="def.type"
                    :disabled="!canAddBlock(def)"
                    @click="addBlock(def, field.handleBlur)"
                  >
                    <component :is="def.icon" v-if="def.icon" data-icon="inline-start" />
                    <span>{{ def.label }}</span>
                    <span
                      v-if="def.maxItems !== undefined"
                      class="ml-auto pl-3 text-xs text-muted-foreground tabular-nums"
                    >
                      {{ countBlockType(def.type) }}/{{ def.maxItems }}
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <FieldDescription v-if="description">{{ description }}</FieldDescription>
          <FieldError v-if="errors.length > 0" :errors="errors" />
        </Field>
      </template>
    </template>
  </ctx.form.Field>
</template>
