<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { clamp } from 'es-toolkit/math'
import { ChevronLeft, ChevronRight, ExternalLink, ImageOff } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { cn } from 'cn'
import type {
  CellImageItem,
  ImageColumnAspect,
  ImageColumnLayout,
  ImageColumnShape,
  ImageColumnSize,
} from './cell-wrapper'
import CellImageThumb from './CellImageThumb.vue'

const {
  items,
  multiple = false,
  shape = 'rounded',
  aspect = 'square',
  size = 'default',
  layout = 'stacked',
  limit = 3,
  ring = false,
  fallback = '',
  preview = true,
  columnTitle = undefined,
} = defineProps<{
  items: readonly CellImageItem[]
  multiple?: boolean
  shape?: ImageColumnShape
  aspect?: ImageColumnAspect
  size?: ImageColumnSize
  layout?: ImageColumnLayout
  limit?: number
  ring?: boolean
  fallback?: string
  preview?: boolean
  columnTitle?: string
}>()

const { t } = useI18n()

const SHAPE_CLASSES: Record<ImageColumnShape, string> = {
  rounded: 'rounded-md',
  circle: 'rounded-full',
  square: 'rounded-none',
}

const COUNT_SIZE_CLASSES: Record<ImageColumnSize, string> = {
  sm: 'h-6 min-w-6 px-1 text-[11px]',
  default: 'h-8 min-w-8 px-1.5 text-xs',
  lg: 'h-10 min-w-10 px-2 text-xs',
}

const previewEnabled = computed(() => preview && items.length > 0)
const visibleItems = computed(() => items.slice(0, Math.max(1, limit)))
const overflowCount = computed(() => Math.max(items.length - visibleItems.value.length, 0))

const lightboxOpen = shallowRef(false)
const activeIndex = shallowRef(0)
const stageError = shallowRef(false)

const activeItem = computed(() => items[activeIndex.value] ?? items[0])
const lightboxTitle = computed(
  () => activeItem.value?.alt || columnTitle || t('table.image.lightboxTitle'),
)

/** 仅允许 http(s) 与站内相对路径，避免行数据注入 `javascript:` 等危险协议 */
const originHref = computed(() => {
  const src = activeItem.value?.src?.trim()
  if (!src) return undefined
  return /^(https?:\/\/|\/(?!\/))/i.test(src) ? src : undefined
})

/** 堆叠模式用负外边距叠图，并按分支索引错开，避免整列 space-x 工具类 */
function stackedOffsetClass(index: number): string | undefined {
  if (layout !== 'stacked' || index === 0) return undefined
  return 'transition-[margin] -ml-2 group-hover/gallery:-ml-0.5'
}

watch(
  () => activeItem.value?.src,
  () => {
    stageError.value = false
  },
)

function openAt(index: number) {
  if (!previewEnabled.value || items.length === 0) return
  const clamped = clamp(index, 0, items.length - 1)
  activeIndex.value = clamped
  lightboxOpen.value = true
}

function showPrev() {
  if (items.length <= 1) return
  activeIndex.value = (activeIndex.value + items.length - 1) % items.length
}

function showNext() {
  if (items.length <= 1) return
  activeIndex.value = (activeIndex.value + 1) % items.length
}

function handleLightboxKeydown(event: KeyboardEvent) {
  if (items.length <= 1) return
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    showPrev()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    showNext()
  }
}

const countBadgeClass = computed(() =>
  cn(
    'relative inline-flex shrink-0 items-center justify-center border border-border/60 bg-muted font-medium text-muted-foreground select-none',
    COUNT_SIZE_CLASSES[size],
    aspect === 'square' && 'aspect-square',
    SHAPE_CLASSES[shape],
    layout === 'stacked' && 'ring-2 ring-background',
    previewEnabled.value &&
      'cursor-pointer transition-colors hover:bg-accent hover:text-accent-foreground',
  ),
)
</script>

<template>
  <div class="inline-flex items-center">
    <CellImageThumb
      v-if="items.length === 0"
      :fallback="fallback"
      :shape="shape"
      :aspect="aspect"
      :size="size"
      :ring="ring"
      :interactive="false"
    />

    <CellImageThumb
      v-else-if="!multiple"
      :src="items[0]?.src"
      :alt="items[0]?.alt"
      :fallback="fallback"
      :shape="shape"
      :aspect="aspect"
      :size="size"
      :ring="ring"
      :interactive="previewEnabled"
      :show-hover-cue="previewEnabled"
      @select="openAt(0)"
    />

    <div
      v-else
      :class="cn('inline-flex items-center', layout === 'stacked' ? 'group/gallery' : 'gap-1.5')"
    >
      <CellImageThumb
        v-for="(item, idx) in visibleItems"
        :key="`${item.src}-${idx}`"
        :src="item.src"
        :alt="item.alt"
        :fallback="fallback"
        :shape="shape"
        :aspect="aspect"
        :size="size"
        :ring="ring || layout === 'stacked'"
        :interactive="previewEnabled"
        :class="stackedOffsetClass(idx)"
        :aria-label="
          previewEnabled
            ? t('table.image.previewAria', { index: idx + 1, total: items.length })
            : undefined
        "
        @select="openAt(idx)"
      />

      <HoverCard v-if="overflowCount > 0" :open-delay="180" :close-delay="100">
        <HoverCardTrigger as-child>
          <button
            type="button"
            :aria-label="t('table.image.moreImages', { count: overflowCount })"
            :class="cn(countBadgeClass, stackedOffsetClass(visibleItems.length))"
            @click.stop="openAt(visibleItems.length)"
          >
            +{{ overflowCount }}
          </button>
        </HoverCardTrigger>
        <HoverCardContent class="w-auto max-w-64 p-2">
          <div class="grid grid-cols-4 gap-1.5">
            <CellImageThumb
              v-for="(item, idx) in items"
              :key="`grid-${item.src}-${idx}`"
              :src="item.src"
              :alt="item.alt"
              :fallback="fallback"
              :shape="shape === 'circle' ? 'rounded' : shape"
              :aspect="aspect"
              size="lg"
              :interactive="previewEnabled"
              :show-hover-cue="previewEnabled"
              :aria-label="t('table.image.previewAria', { index: idx + 1, total: items.length })"
              @select="openAt(idx)"
            />
          </div>
        </HoverCardContent>
      </HoverCard>
    </div>

    <Dialog v-if="previewEnabled && lightboxOpen" v-model:open="lightboxOpen">
      <DialogContent
        class="max-w-3xl gap-3 p-4 sm:p-5"
        @click.stop
        @keydown="handleLightboxKeydown"
      >
        <DialogHeader class="flex-row items-center justify-between gap-3 pr-6 text-left">
          <div class="flex min-w-0 items-center gap-2">
            <DialogTitle class="truncate text-sm font-medium">
              {{ lightboxTitle }}
            </DialogTitle>
            <Badge v-if="items.length > 1" variant="secondary" class="shrink-0 tabular-nums">
              {{ activeIndex + 1 }} / {{ items.length }}
            </Badge>
          </div>
          <DialogDescription class="sr-only">
            {{ t('table.image.lightboxDescription') }}
          </DialogDescription>
        </DialogHeader>

        <div
          class="bg-muted/40 relative flex min-h-64 max-h-[65vh] items-center justify-center overflow-hidden rounded-md border"
        >
          <img
            v-if="activeItem?.src && !stageError"
            :src="activeItem.src"
            :alt="activeItem.alt ?? ''"
            class="max-h-[65vh] w-auto max-w-full object-contain"
            @error="stageError = true"
          />
          <Empty v-else class="border-0 py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageOff aria-hidden="true" />
              </EmptyMedia>
              <EmptyDescription class="text-xs">
                {{ t('table.image.brokenImage') }}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>

          <template v-if="items.length > 1">
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              class="absolute left-2 top-1/2 -translate-y-1/2 rounded-full opacity-90 shadow-sm"
              :aria-label="t('table.image.prevImage')"
              @click="showPrev"
            >
              <ChevronLeft />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              class="absolute right-2 top-1/2 -translate-y-1/2 rounded-full opacity-90 shadow-sm"
              :aria-label="t('table.image.nextImage')"
              @click="showNext"
            >
              <ChevronRight />
            </Button>
          </template>
        </div>

        <div class="flex items-center justify-between gap-3">
          <div
            v-if="items.length > 1"
            class="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
          >
            <button
              v-for="(item, idx) in items"
              :key="`strip-${item.src}-${idx}`"
              type="button"
              :aria-label="t('table.image.previewAria', { index: idx + 1, total: items.length })"
              :class="
                cn(
                  'shrink-0 overflow-hidden rounded-md border transition-opacity',
                  idx === activeIndex
                    ? 'border-primary ring-2 ring-primary/30 opacity-100'
                    : 'border-border opacity-60 hover:opacity-100',
                )
              "
              @click="activeIndex = idx"
            >
              <CellImageThumb
                :src="item.src"
                :alt="item.alt"
                :fallback="fallback"
                shape="square"
                aspect="square"
                size="default"
                :interactive="false"
                class="border-0"
              />
            </button>
          </div>
          <span v-else class="text-xs text-muted-foreground truncate">
            {{ activeItem?.alt }}
          </span>

          <Button v-if="originHref" variant="outline" size="sm" as-child class="shrink-0">
            <a :href="originHref" target="_blank" rel="noopener noreferrer">
              <ExternalLink data-icon="inline-start" />
              {{ t('table.image.openOriginal') }}
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  </div>
</template>
