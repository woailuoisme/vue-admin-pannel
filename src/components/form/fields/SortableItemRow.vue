<script setup lang="ts">
import { computed, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { useSortable } from '@dnd-kit/vue/sortable'
import { useAutoAnimate } from '@formkit/auto-animate/vue'
import { cn } from 'cn'
import SortableDragHandle from './SortableDragHandle.vue'

export type SortableItemVariant = 'header-card' | 'compact-rail' | 'attachment-row'

const {
  itemId,
  index,
  canDrag = false,
  dragDisabled = false,
  variant = 'header-card',
} = defineProps<{
  itemId: string
  index: number
  canDrag?: boolean
  dragDisabled?: boolean
  variant?: SortableItemVariant
}>()

const rootRef = useTemplateRef<HTMLElement>('rootEl')
const handleRef = useTemplateRef<ComponentPublicInstance>('handleEl')
const [collapseBodyRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 })

/** 未启用拖拽时容器不渲染 DragDropProvider，因此不能调用 useSortable */
const sortable = canDrag
  ? useSortable({
      id: () => itemId,
      index: () => index,
      element: rootRef,
      handle: handleRef,
      disabled: () => dragDisabled,
      transition: { duration: 200, idle: true },
    })
  : null

const isDragging = computed(() => Boolean(sortable?.isDragging.value))
</script>

<template>
  <!-- 紧凑三栏形态：左全高拖拽手柄 + 中主内容 + 右竖排动作条 -->
  <div
    v-if="variant === 'compact-rail'"
    ref="rootEl"
    :class="
      cn(
        'flex items-stretch overflow-hidden rounded-lg border bg-card transition-shadow',
        isDragging && 'relative z-10 opacity-75 shadow-md ring-2 ring-ring/40',
      )
    "
  >
    <div
      v-if="canDrag"
      class="flex shrink-0 items-center justify-center border-r bg-muted/30 px-1.5"
    >
      <SortableDragHandle ref="handleEl" :disabled="dragDisabled" />
    </div>

    <div class="min-w-0 flex-1 p-3">
      <slot />
    </div>

    <div
      v-if="$slots.actions"
      class="flex shrink-0 flex-col items-center justify-center gap-0.5 border-l bg-muted/20 px-1 py-1.5"
    >
      <slot name="actions" />
    </div>
  </div>

  <!-- 紧凑单行形态（用于 Attachment / KeyValue 等行容器） -->
  <div
    v-else-if="variant === 'attachment-row'"
    ref="rootEl"
    :class="
      cn(
        'flex items-center gap-2 transition-shadow',
        isDragging && 'relative z-10 opacity-75 shadow-md ring-2 ring-ring/40',
      )
    "
  >
    <SortableDragHandle v-if="canDrag" ref="handleEl" :disabled="dragDisabled" />

    <div class="min-w-0 flex-1">
      <slot />
    </div>

    <div v-if="$slots.actions" class="flex shrink-0 items-center gap-0.5">
      <slot name="actions" />
    </div>
  </div>

  <!-- 默认顶栏可折叠卡片形态（无外层 gap，由展开内容自身提供顶部间距以消除折叠空隙） -->
  <div
    v-else
    ref="rootEl"
    :class="
      cn(
        'flex flex-col rounded-lg border bg-card p-3 transition-shadow',
        isDragging && 'relative z-10 opacity-75 shadow-md ring-2 ring-ring/40',
      )
    "
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <SortableDragHandle v-if="canDrag" ref="handleEl" :disabled="dragDisabled" />
        <slot name="header" />
      </div>

      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </div>

    <div ref="collapseBodyRef">
      <slot />
    </div>
  </div>
</template>
