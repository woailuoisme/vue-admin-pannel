<script setup lang="ts">
import { computed } from 'vue'
import { cloneDeep } from 'es-toolkit/object'
import { ChevronDown, Plus } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveLabel } from '@/lib/reactive'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from 'cn'
import type { BuilderBlockConfig, BuilderFieldConfig, BuilderFieldValueItem } from '../types'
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
  config: BuilderFieldConfig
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
  getKey: getBlockKey,
  bindReplacementKey,
  clearCollapseState,
  toggleCollapse,
  isCollapsed,
} = useKeyedCollapsibleItems<BuilderFieldValueItem>({
  keyPrefix: 'builder',
  isCollapsible: () => Boolean(config.collapsible),
  defaultCollapsed: () => Boolean(config.collapsed),
})

const items = computed<BuilderFieldValueItem[]>(() =>
  Array.isArray(modelValue.value) ? (modelValue.value as BuilderFieldValueItem[]) : [],
)

const blockMap = computed(() => new Map(config.blocks.map((b) => [b.type, b] as const)))
const isReorderable = computed(() => config.reorderable !== false)
const addBlockLabel = computed(() => resolveLabel(config.addLabel) || t('form.addBlock'))

function commitBlocks(next: BuilderFieldValueItem[]) {
  modelValue.value = next
  emit('blur')
}

const {
  minItems,
  canAddItem: canAddTotal,
  insertItem,
  removeItem,
  cloneItem: cloneItemAt,
  moveItem,
  reorderItems,
} = useListFieldItems<BuilderFieldValueItem>({
  items: () => items.value,
  commit: commitBlocks,
  minItems: () => config.minItems,
  maxItems: () => config.maxItems,
  reorderable: () => isReorderable.value,
  disabled: () => disabled,
  onRemove: (item) => clearCollapseState(item),
})

function countOfType(blockType: string): number {
  return items.value.filter((item) => item.type === blockType).length
}

function canAddBlock(block: BuilderBlockConfig): boolean {
  if (!canAddTotal.value) return false
  if (block.maxItems !== undefined && countOfType(block.type) >= block.maxItems) return false
  return true
}

const resolvedBlocksMenu = computed(() =>
  config.blocks.map((block) => ({
    block,
    label: resolveLabel(block.label),
    disabled: !canAddBlock(block),
  })),
)

const resolvedItems = computed(() =>
  items.value.map((item, index) => {
    const block = blockMap.value.get(item.type)
    return {
      key: getBlockKey(item),
      item,
      index,
      block,
      label: resolveLabel(block?.label) || item.type,
      collapsed: isCollapsed(item),
      canClone: Boolean(block && canAddBlock(block)),
    }
  }),
)

function addBlock(block: BuilderBlockConfig) {
  if (!canAddBlock(block)) return
  insertItem({
    type: block.type,
    data: block.defaultData ? block.defaultData() : {},
  })
}

function cloneItem(index: number) {
  cloneItemAt(index, (target) => {
    const blockDef = blockMap.value.get(target.type)
    if (!blockDef || !canAddBlock(blockDef)) return null
    return { type: target.type, data: cloneDeep(target.data) }
  })
}

function updateBlockField(index: number, fieldName: string, nextVal: unknown) {
  const next = [...items.value]
  const current = next[index]
  if (!current) return
  next[index] = bindReplacementKey(current, {
    type: current.type,
    data: { ...current.data, [fieldName]: nextVal },
  })
  formCtx.clearFieldError(`${config.name}[${index}].data.${fieldName}`)
  modelValue.value = next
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
        v-for="entry in resolvedItems"
        :key="entry.key"
        :item-id="entry.key"
        :index="entry.index"
        :can-drag="isReorderable"
        :drag-disabled="disabled"
        variant="header-card"
      >
        <template #header>
          <div class="flex items-center gap-2">
            <button
              v-if="config.collapsible"
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-medium hover:text-primary"
              @click="toggleCollapse(entry.item)"
            >
              <ChevronDown :class="cn('size-3.5 transition-transform', entry.collapsed && '-rotate-90')" />
              <span>{{ entry.label }}</span>
            </button>
            <template v-else>
              <component :is="entry.block.icon" v-if="entry.block?.icon" class="size-4 text-muted-foreground" />
              <span class="text-xs font-medium">{{ entry.label }}</span>
            </template>
            <Badge variant="outline">#{{ entry.index + 1 }}</Badge>
          </div>
        </template>

        <template #actions>
          <SortableItemActions
            :index="entry.index"
            :total="resolvedItems.length"
            :reorderable="isReorderable"
            :cloneable="config.cloneable"
            :can-clone="entry.canClone"
            :can-delete="resolvedItems.length > minItems"
            :disabled="disabled"
            @move-up="moveItem(entry.index, -1)"
            @move-down="moveItem(entry.index, 1)"
            @clone="cloneItem(entry.index)"
            @remove="removeItem(entry.index)"
          />
        </template>

        <FormSubFieldGrid
          v-if="!entry.collapsed && entry.block"
          :id-prefix="`${id}-${entry.index}`"
          :field-path-prefix="`${config.name}[${entry.index}].data`"
          :fields="entry.block.fields"
          :row-values="entry.item.data"
          :columns="entry.block.columns ?? 2"
          :disabled="disabled"
          class="pt-3"
          @update-field="(fieldName, val) => updateBlockField(entry.index, fieldName, val)"
          @blur="emit('blur')"
        />
      </SortableItemRow>
    </SortableListContainer>

    <div>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" :disabled="!canAddTotal">
            <Plus data-icon="inline-start" />
            {{ addBlockLabel }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" class="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem
              v-for="item in resolvedBlocksMenu"
              :key="item.block.type"
              :disabled="item.disabled"
              @click="addBlock(item.block)"
            >
              <component :is="item.block.icon" v-if="item.block.icon" />
              <span>{{ item.label }}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>
