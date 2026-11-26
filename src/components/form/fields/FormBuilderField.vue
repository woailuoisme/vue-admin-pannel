<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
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
import FormFieldShell from '../FormFieldShell.vue'
import { resolveGridColumnsClass, resolveLabel } from '../factories'
import type {
  BuilderBlockConfig,
  BuilderFieldConfig,
  BuilderFieldValueItem,
  FormValues,
} from '../types'
import { useFormSchemaContext } from '../useFormSchema'
import FieldControlSwitch from './FieldControlSwitch.vue'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: BuilderFieldConfig
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: BuilderFieldValueItem[]]
  blur: []
}>()

const { t } = useI18n()
const formCtx = useFormSchemaContext()
const toggledSet = ref<Set<number>>(new Set())

const items = computed<BuilderFieldValueItem[]>(() =>
  Array.isArray(props.modelValue) ? (props.modelValue as BuilderFieldValueItem[]) : [],
)

const blockMap = computed(() => new Map(props.config.blocks.map((b) => [b.type, b] as const)))

const minItems = computed(() => props.config.minItems ?? 0)
const canAddTotal = computed(
  () =>
    !props.disabled &&
    (props.config.maxItems === undefined || items.value.length < props.config.maxItems),
)

function countOfType(blockType: string): number {
  return items.value.filter((item) => item.type === blockType).length
}

function canAddBlock(block: BuilderBlockConfig): boolean {
  if (!canAddTotal.value) return false
  if (block.maxItems !== undefined && countOfType(block.type) >= block.maxItems) return false
  return true
}

function addBlock(block: BuilderBlockConfig) {
  if (!canAddBlock(block)) return
  const next: BuilderFieldValueItem = {
    type: block.type,
    data: block.defaultData ? block.defaultData() : {},
  }
  emit('update:modelValue', [...items.value, next])
  emit('blur')
}

function removeBlock(index: number) {
  if (props.disabled || items.value.length <= minItems.value) return
  emit(
    'update:modelValue',
    items.value.filter((_, idx) => idx !== index),
  )
  emit('blur')
}

function cloneBlock(index: number) {
  const target = items.value[index]
  if (!target) return
  const blockDef = blockMap.value.get(target.type)
  if (!blockDef || !canAddBlock(blockDef)) return
  const next = [...items.value]
  next.splice(index + 1, 0, {
    type: target.type,
    data: { ...target.data },
  })
  emit('update:modelValue', next)
  emit('blur')
}

function moveBlock(index: number, delta: -1 | 1) {
  if (props.disabled) return
  const targetIdx = index + delta
  if (targetIdx < 0 || targetIdx >= items.value.length) return
  const next = [...items.value]
  const cur = next[index]!
  next[index] = next[targetIdx]!
  next[targetIdx] = cur
  emit('update:modelValue', next)
  emit('blur')
}

function toggleCollapse(index: number) {
  const next = new Set(toggledSet.value)
  if (next.has(index)) {
    next.delete(index)
  } else {
    next.add(index)
  }
  toggledSet.value = next
}

function isCollapsed(index: number): boolean {
  if (!props.config.collapsible) return false
  return props.config.collapsed ? !toggledSet.value.has(index) : toggledSet.value.has(index)
}

function updateBlockField(index: number, fieldName: string, nextVal: unknown) {
  const next = [...items.value]
  const current = next[index]
  if (!current) return
  next[index] = {
    type: current.type,
    data: { ...current.data, [fieldName]: nextVal },
  }
  formCtx.clearServerError(`${props.config.name}.${index}.data.${fieldName}`)
  emit('update:modelValue', next)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div
      v-for="(item, index) in items"
      :key="index"
      class="flex flex-col gap-3 rounded-lg border bg-card p-3"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button
            v-if="config.collapsible"
            type="button"
            class="inline-flex items-center gap-1.5 text-xs font-medium hover:text-primary"
            @click="toggleCollapse(index)"
          >
            <ChevronDown
              :class="cn('size-3.5 transition-transform', isCollapsed(index) && '-rotate-90')"
            />
            <span>{{ resolveLabel(blockMap.get(item.type)?.label) || item.type }}</span>
          </button>
          <template v-else>
            <component
              :is="blockMap.get(item.type)?.icon"
              v-if="blockMap.get(item.type)?.icon"
              class="size-4 text-muted-foreground"
            />
            <span class="text-xs font-medium">
              {{ resolveLabel(blockMap.get(item.type)?.label) || item.type }}
            </span>
          </template>
          <Badge variant="outline" class="font-mono text-[10px]">#{{ index + 1 }}</Badge>
        </div>

        <div class="flex items-center gap-1">
          <template v-if="config.reorderable !== false">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || index === 0"
              :aria-label="t('table.moveUp')"
              @click="moveBlock(index, -1)"
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || index === items.length - 1"
              :aria-label="t('table.moveDown')"
              @click="moveBlock(index, 1)"
            >
              <ArrowDown />
            </Button>
          </template>

          <Button
            v-if="config.cloneable"
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="!blockMap.get(item.type) || !canAddBlock(blockMap.get(item.type)!)"
            :aria-label="t('form.cloneItem')"
            @click="cloneBlock(index)"
          >
            <Copy />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="disabled || items.length <= minItems"
            :aria-label="t('actions.delete')"
            @click="removeBlock(index)"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div
        v-if="!isCollapsed(index) && blockMap.get(item.type)"
        :class="cn('grid gap-3', resolveGridColumnsClass(blockMap.get(item.type)?.columns ?? 1))"
      >
        <FormFieldShell
          v-for="subField in blockMap.get(item.type)!.fields"
          :key="subField.name"
          :id="`${id}-${index}-${subField.name}`"
          :name="`${config.name}.${index}.data.${subField.name}`"
          :label="resolveLabel(subField.kind === 'hidden' ? undefined : subField.label)"
          :description="resolveLabel(subField.kind === 'hidden' ? undefined : subField.description)"
          :hint="resolveLabel(subField.kind === 'hidden' ? undefined : subField.hint)"
          :required="subField.kind === 'hidden' ? false : subField.required"
          :disabled="disabled"
          :errors="formCtx.getFieldErrors(`${config.name}.${index}.data.${subField.name}`, [])"
        >
          <template #default="{ id: subId, invalid: subInvalid }">
            <FieldControlSwitch
              :id="subId"
              :model-value="item.data[subField.name]"
              :values="item.data"
              :config="subField"
              :disabled="disabled"
              :invalid="subInvalid"
              @update:model-value="(val) => updateBlockField(index, subField.name, val)"
              @blur="emit('blur')"
            />
          </template>
        </FormFieldShell>
      </div>
    </div>

    <div>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" :disabled="!canAddTotal">
            <Plus data-icon="inline-start" />
            <span>{{ resolveLabel(config.addLabel) || t('form.addBlock') }}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem
              v-for="block in config.blocks"
              :key="block.type"
              :disabled="!canAddBlock(block)"
              @select="addBlock(block)"
            >
              <component :is="block.icon" v-if="block.icon" />
              <span>{{ resolveLabel(block.label) }}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>
