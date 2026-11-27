<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Expand, ImageOff } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import type { ImageColumnAspect, ImageColumnShape, ImageColumnSize } from './cell-wrapper'

const {
  src = undefined,
  alt = '',
  fallback = '',
  shape = 'rounded',
  aspect = 'square',
  size = 'default',
  ring = false,
  interactive = false,
  showHoverCue = false,
  ariaLabel = undefined,
} = defineProps<{
  src?: string
  alt?: string
  fallback?: string
  shape?: ImageColumnShape
  aspect?: ImageColumnAspect
  size?: ImageColumnSize
  ring?: boolean
  interactive?: boolean
  showHoverCue?: boolean
  ariaLabel?: string
}>()

const emit = defineEmits<{
  select: []
}>()

const { t } = useI18n()

const SHAPE_CLASSES: Record<ImageColumnShape, string> = {
  rounded: 'rounded-md',
  circle: 'rounded-full',
  square: 'rounded-none',
}

const SIZE_CLASSES: Record<ImageColumnSize, string> = {
  sm: 'h-6',
  default: 'h-8',
  lg: 'h-10',
}

const ASPECT_CLASSES: Record<ImageColumnAspect, string> = {
  square: 'aspect-square',
  landscape: 'aspect-4/3',
  video: 'aspect-video',
  portrait: 'aspect-3/4',
}

const hasSrc = computed(() => Boolean(src?.trim()))
const loadState = shallowRef<'loading' | 'loaded' | 'error'>(hasSrc.value ? 'loading' : 'error')

watch(
  () => src,
  (next) => {
    loadState.value = next?.trim() ? 'loading' : 'error'
  },
)

const showFallback = computed(() => !hasSrc.value || loadState.value === 'error')
const isLoading = computed(() => hasSrc.value && loadState.value === 'loading')

const containerClass = computed(() =>
  cn(
    'group/thumb relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/60 bg-muted select-none',
    SIZE_CLASSES[size],
    ASPECT_CLASSES[aspect],
    SHAPE_CLASSES[shape],
    ring && 'ring-2 ring-background',
    interactive &&
      'cursor-zoom-in transition-transform duration-150 hover:z-10 hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  ),
)

function handleClick(event: MouseEvent) {
  if (!interactive) return
  event.stopPropagation()
  emit('select')
}
</script>

<template>
  <component
    :is="interactive ? 'button' : 'span'"
    :type="interactive ? 'button' : undefined"
    :aria-label="
      interactive ? (ariaLabel ?? (alt || t('table.image.previewSingleAria'))) : undefined
    "
    :class="containerClass"
    @click="handleClick"
  >
    <Skeleton v-if="isLoading" class="absolute inset-0 rounded-none" aria-hidden="true" />
    <img
      v-if="!showFallback"
      :src="src"
      :alt="alt"
      loading="lazy"
      decoding="async"
      class="relative size-full object-cover"
      @load="loadState = 'loaded'"
      @error="loadState = 'error'"
    />
    <span
      v-else-if="fallback"
      class="text-muted-foreground relative px-1 text-[10px] font-medium leading-none"
    >
      {{ fallback }}
    </span>
    <ImageOff v-else class="text-muted-foreground/70 relative size-3.5" aria-hidden="true" />

    <span
      v-if="showHoverCue && !showFallback"
      class="bg-background/55 text-foreground pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover/thumb:opacity-100"
      aria-hidden="true"
    >
      <Expand class="size-3.5" />
    </span>
  </component>
</template>
