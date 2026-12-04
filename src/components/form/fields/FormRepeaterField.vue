<script setup lang="ts">
import { computed } from 'vue'
import { cloneDeep } from 'es-toolkit/object'
import { ChevronDown, Plus } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveLabel } from '@/lib/reactive'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import type { FormValues, RepeaterFieldConfig } from '../types'
import { useFormSchemaContext } from '../useFormSchema'
import FormSubFieldGrid from './FormSubFieldGrid.vue'
import SortableItemActions from '../sortable/SortableItemActions.vue'
import SortableItemRow from '../sortable/SortableItemRow.vue'
import SortableListContainer from '../sortable/SortableListContainer.vue'
import { useKeyedCollapsibleItems } from '../composables/useKeyedCollapsibleItems'
import { useListFieldItems } from '../composables/useListFieldItems'

const {
  id,
  labelId = undefined,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  labelId?: string
  config: RepeaterFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const formCtx = useFormSchemaContext()

const {
  getKey: getItemKey,
  bindReplacementKey,
  clearCollapseState,
  toggleCollapse,
  isCollapsed,
} = useKeyedCollapsibleItems<FormValues>({
  keyPrefix: 'repeater',
  isCollapsible: () => Boolean(config.collapsible) && !config.compact,
  defaultCollapsed: () => Boolean(config.collapsed),
})

const items = computed<FormValues[]>(() => (Array.isArray(modelValue.value) ? (modelValue.value as FormValues[]) : []))

const isReorderable = computed(() => Boolean(config.reorderable))
const isCompact = computed(() => Boolean(config.compact))
const addButtonLabel = computed(() => resolveLabel(config.addLabel) || t('form.addItem'))

function commitItems(next: FormValues[]) {
  modelValue.value = next
  emit('blur')
}

const {
  minItems,
  canAddItem: canAdd,
  insertItem,
  removeItem,
  cloneItem: cloneItemAt,
  moveItem,
  reorderItems,
} = useListFieldItems<FormValues>({
  items: () => items.value,
  commit: commitItems,
  minItems: () => config.minItems,
  maxItems: () => config.maxItems,
  reorderable: () => isReorderable.value,
  disabled: () => disabled,
  onRemove: (item) => clearCollapseState(item),
})

function addItem() {
  insertItem(config.defaultItem())
}

function cloneItem(index: number) {
  cloneItemAt(index, (item) => cloneDeep(item))
}

function updateItemField(index: number, fieldName: string, nextVal: unknown) {
  const next = [...items.value]
  const current = next[index] ?? {}
  next[index] = bindReplacementKey(current, { ...current, [fieldName]: nextVal })
  formCtx.clearFieldError(`${config.name}[${index}].${fieldName}`)
  modelValue.value = next
}

function resolveItemTitle(index: number, item: FormValues): string {
  if (typeof config.itemLabel === 'function') {
    return config.itemLabel(index, item)
  }
  if (config.itemLabel) {
    return `${config.itemLabel} #${index + 1}`
  }
  return `#${index + 1}`
}
</script>

<template>
  <div
    :id="id"
    role="group"
    tabindex="-1"
    :aria-labelledby="labelId"
    :aria-invalid="invalid ? true : undefined"
    class="flex flex-col gap-3 focus:outline-none"
  >
    <SortableListContainer :reorderable="isReorderable" :disabled="disabled" @reorder="reorderItems">
      <SortableItemRow
        v-for="(item, index) in items"
        :key="getItemKey(item)"
        :item-id="getItemKey(item)"
        :index="index"
        :can-drag="isReorderable"
        :drag-disabled="disabled"
        :variant="isCompact ? 'compact-rail' : 'header-card'"
      >
        <template v-if="!isCompact" #header>
          <button
            v-if="config.collapsible"
            type="button"
            class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            @click="toggleCollapse(item)"
          >
            <ChevronDown :class="cn('size-3.5 transition-transform', isCollapsed(item) && '-rotate-90')" />
            <span>{{ resolveItemTitle(index, item) }}</span>
          </button>
          <span v-else class="text-xs font-medium text-muted-foreground">
            {{ resolveItemTitle(index, item) }}
          </span>
        </template>

        <template #actions>
          <SortableItemActions
            :index="index"
            :total="items.length"
            :reorderable="isReorderable"
            :cloneable="config.cloneable"
            :can-clone="canAdd"
            :can-delete="items.length > minItems"
            :disabled="disabled"
            :vertical="isCompact"
            @move-up="moveItem(index, -1)"
            @move-down="moveItem(index, 1)"
            @clone="cloneItem(index)"
            @remove="removeItem(index)"
          />
        </template>

        <FormSubFieldGrid
          v-if="isCompact || !isCollapsed(item)"
          :id-prefix="`${id}-${index}`"
          :field-path-prefix="`${config.name}[${index}]`"
          :fields="config.fields"
          :row-values="item"
          :columns="config.columns ?? 2"
          :disabled="disabled"
          :class="!isCompact && 'pt-3'"
          @update-field="(fieldName, val) => updateItemField(index, fieldName, val)"
          @blur="emit('blur')"
        />
      </SortableItemRow>
    </SortableListContainer>

    <div>
      <Button type="button" variant="outline" size="sm" :disabled="!canAdd" @click="addItem">
        <Plus data-icon="inline-start" />
        {{ addButtonLabel }}
      </Button>
    </div>
  </div>
</template>
