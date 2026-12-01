<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge, type BadgeVariants } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import { STATUS_DOT_CLASSES, type StatusDotTone } from '@/components/display'
import { resolveLabel } from '@/lib/layout-grid'
import type { FilterOption } from '../types'

const {
  value,
  options,
  editMode = 'click',
  badgeVariant = undefined,
  statusDot = undefined,
  disabled = false,
  ariaLabel = undefined,
  onCommit,
} = defineProps<{
  value: string
  options: readonly FilterOption[]
  editMode?: 'click' | 'always'
  badgeVariant?: BadgeVariants['variant']
  statusDot?: StatusDotTone
  disabled?: boolean
  ariaLabel?: string
  onCommit: (nextValue: string) => Promise<void> | void
}>()

const { t } = useI18n()
const editing = shallowRef(editMode === 'always')
const open = shallowRef(false)
const pending = shallowRef(false)

watch(
  () => editMode,
  (nextMode) => {
    if (nextMode === 'always') {
      editing.value = true
    } else if (!open.value) {
      editing.value = false
    }
  },
)

const resolvedOptions = computed(() =>
  options.map((opt) => ({
    value: opt.value,
    label: resolveLabel(opt.label),
  })),
)

const currentLabel = computed(
  () => resolvedOptions.value.find((opt) => opt.value === value)?.label ?? value,
)

function startEditing() {
  if (disabled || pending.value) return
  editing.value = true
  open.value = true
}

function onOpenChange(nextOpen: boolean) {
  open.value = nextOpen
  if (!nextOpen && editMode === 'click' && !pending.value) {
    editing.value = false
  }
}

async function handleSelect(nextVal: unknown) {
  if (typeof nextVal !== 'string' || nextVal === value) {
    if (editMode === 'click') editing.value = false
    return
  }
  pending.value = true
  try {
    await onCommit(nextVal)
  } catch {
    // Error presentation belongs to the mutation/commit handler
  } finally {
    pending.value = false
    open.value = false
    if (editMode === 'click') {
      editing.value = false
    }
  }
}
</script>

<template>
  <div class="inline-flex items-center gap-1.5" @click.stop>
    <button
      v-if="editMode === 'click' && !editing"
      type="button"
      :disabled="disabled"
      :aria-label="
        ariaLabel
          ? `${ariaLabel} (${t('table.editable.clickToEdit')})`
          : t('table.editable.clickToEdit')
      "
      :class="
        cn(
          'group/edit inline-flex items-center gap-1.5 rounded px-1 py-0.5 transition-colors',
          !disabled && 'cursor-pointer hover:bg-muted/60',
          disabled && 'cursor-default opacity-60',
        )
      "
      @click="startEditing"
    >
      <span
        v-if="statusDot"
        :class="cn('inline-block size-2 shrink-0 rounded-full', STATUS_DOT_CLASSES[statusDot])"
        aria-hidden="true"
      />
      <Badge v-if="badgeVariant" :variant="badgeVariant">
        {{ currentLabel }}
      </Badge>
      <span v-else class="text-sm">{{ currentLabel }}</span>
      <ChevronDown
        v-if="!disabled"
        class="size-3 text-muted-foreground opacity-0 transition-opacity group-hover/edit:opacity-100"
      />
    </button>

    <template v-else>
      <Select
        :model-value="value"
        :open="open"
        :disabled="disabled || pending"
        @update:open="onOpenChange"
        @update:model-value="handleSelect"
      >
        <SelectTrigger class="h-8 w-auto min-w-28 text-xs" :aria-label="ariaLabel">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem v-for="opt in resolvedOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Spinner v-if="pending" class="size-3.5 shrink-0 text-muted-foreground" />
    </template>
  </div>
</template>
