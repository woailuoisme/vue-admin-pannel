<script setup lang="ts">
import {
  computed,
  defineComponent,
  onScopeDispose,
  shallowRef,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
  type PropType,
} from 'vue'
import { useSortable } from '@dnd-kit/vue/sortable'
import { useAutoAnimate } from '@formkit/auto-animate/vue'
import { cn } from 'cn'
import SortableDragHandle from './SortableDragHandle.vue'

export type SortableItemVariant = 'header-card' | 'compact-rail' | 'attachment-row'

const VARIANT_ROOT_CLASSES: Record<SortableItemVariant, string> = {
  'compact-rail': 'flex items-stretch overflow-hidden rounded-lg border bg-card transition-shadow',
  'attachment-row': 'flex items-center gap-2 transition-shadow',
  'header-card': 'flex flex-col rounded-lg border bg-card p-3 transition-shadow',
}

const SortableBinding = defineComponent({
  name: 'SortableBinding',
  props: {
    itemId: { type: String, required: true },
    index: { type: Number, required: true },
    dragDisabled: { type: Boolean, default: false },
    rootEl: { type: Object as PropType<HTMLElement | null>, default: null },
    handleEl: { type: Object as PropType<ComponentPublicInstance | null>, default: null },
  },
  emits: {
    dragging: (val: boolean) => typeof val === 'boolean',
  },
  setup(props, { emit }) {
    const sortable = useSortable({
      id: () => props.itemId,
      index: () => props.index,
      element: () => props.rootEl ?? undefined,
      handle: () => props.handleEl ?? undefined,
      disabled: () => props.dragDisabled,
      transition: { duration: 200, idle: true },
    })

    watch(
      sortable.isDragging,
      (val) => {
        emit('dragging', Boolean(val))
      },
      { immediate: true },
    )

    onScopeDispose(() => {
      emit('dragging', false)
    })

    return () => null
  },
})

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
const isDraggingState = shallowRef(false)
const isDragging = computed(() => canDrag && isDraggingState.value)
</script>

<template>
  <div
    ref="rootEl"
    :class="cn(VARIANT_ROOT_CLASSES[variant], isDragging && 'relative z-10 opacity-75 shadow-md ring-2 ring-ring/40')"
  >
    <!-- 仅在启用排序时挂载 useSortable 绑定，支持 reorderable 动态切换而不与 DragDropProvider 失步 -->
    <SortableBinding
      v-if="canDrag"
      :item-id="itemId"
      :index="index"
      :drag-disabled="dragDisabled"
      :root-el="rootRef"
      :handle-el="handleRef"
      @dragging="(val) => (isDraggingState = val)"
    />

    <!-- 紧凑三栏形态：左全高拖拽手柄 + 中主内容 + 右竖排动作条 -->
    <template v-if="variant === 'compact-rail'">
      <div v-if="canDrag" class="flex shrink-0 items-center justify-center border-r bg-muted/30 px-1.5">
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
    </template>

    <!-- 紧凑单行形态（用于 Attachment / KeyValue 等行容器） -->
    <template v-else-if="variant === 'attachment-row'">
      <SortableDragHandle v-if="canDrag" ref="handleEl" :disabled="dragDisabled" />

      <div class="min-w-0 flex-1">
        <slot />
      </div>

      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-0.5">
        <slot name="actions" />
      </div>
    </template>

    <!-- 默认顶栏可折叠卡片形态（无外层 gap，由展开内容自身提供顶部间距以消除折叠空隙） -->
    <template v-else>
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
    </template>
  </div>
</template>
