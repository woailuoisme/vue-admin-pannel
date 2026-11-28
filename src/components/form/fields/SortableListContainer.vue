<script setup lang="ts">
import { useTemplateRef, watchEffect, type HTMLAttributes } from 'vue'
import { DragDropProvider } from '@dnd-kit/vue'
import { autoAnimate } from '@formkit/auto-animate'
import { cn } from 'cn'
import { readSortableReorder, type SortableDragEndEvent } from './sortable-utils'

const {
  reorderable = false,
  disabled = false,
  class: className = undefined,
} = defineProps<{
  reorderable?: boolean
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  reorder: [from: number, to: number]
}>()

const animateHostRef = useTemplateRef<HTMLDivElement>('animateHost')

watchEffect((onCleanup) => {
  const el = animateHostRef.value
  if (reorderable || !el) return
  const controller = autoAnimate(el, { duration: 180 })
  onCleanup(() => {
    controller.destroy?.()
  })
})

function handleDragEnd(event: SortableDragEndEvent) {
  if (disabled || !reorderable) return
  const coords = readSortableReorder(event)
  if (coords) {
    emit('reorder', coords.from, coords.to)
  }
}
</script>

<template>
  <!-- 排序开启时由 @dnd-kit/vue 独占控制，关闭时由 @formkit/auto-animate 接管增删过渡，二者绝不同容器共存 -->
  <DragDropProvider v-if="reorderable" @drag-end="handleDragEnd">
    <div :class="cn('flex flex-col gap-3', className)">
      <slot />
    </div>
  </DragDropProvider>
  <div v-else ref="animateHost" :class="cn('flex flex-col gap-3', className)">
    <slot />
  </div>
</template>
