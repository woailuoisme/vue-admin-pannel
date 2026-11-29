<script setup lang="ts">
import { computed } from 'vue'
import {
  ImageGallery,
  normalizeDisplayImages,
  type ImageDisplayLayout,
  type ImageDisplayShape,
  type ImageDisplaySize,
} from '@/components/display'
import { resolveLabel } from '@/lib/layout-grid'
import type { ImageEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: ImageEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)

const altText = computed(() =>
  typeof config.alt === 'function' ? config.alt(record) : (config.alt ?? ''),
)
const fallbackText = computed(() =>
  typeof config.fallback === 'function' ? config.fallback(record) : (config.fallback ?? ''),
)

const isMultiple = computed(() => Array.isArray(value))
const items = computed(() => normalizeDisplayImages(value, altText.value))

const resolvedLayout = computed<ImageDisplayLayout>(
  () => config.layout ?? (config.stacked === false ? 'strip' : 'stacked'),
)

const resolvedShape = computed<ImageDisplayShape>(() => {
  if (config.shape) return config.shape
  if (config.circular === true) return 'circle'
  if (config.circular === false) return 'rounded'
  return isMultiple.value && resolvedLayout.value === 'stacked' ? 'circle' : 'rounded'
})

const resolvedSize = computed<ImageDisplaySize>(
  () => config.avatarSize ?? (isMultiple.value ? 'sm' : 'default'),
)
</script>

<template>
  <InfolistEntryShell
    :label="labelText"
    :hint="hintText"
    :description="descriptionText"
    :tooltip="typeof config.tooltip === 'function' ? config.tooltip(value, record) : config.tooltip"
    :align="config.align"
    :hide-label="hideLabel"
    :action="config.action"
    :record="record"
  >
    <span v-if="items.length === 0 && !fallbackText" class="text-muted-foreground">
      {{ placeholderText }}
    </span>

    <ImageGallery
      v-else
      :items="items"
      :multiple="isMultiple"
      :shape="resolvedShape"
      :aspect="config.aspect ?? 'square'"
      :size="resolvedSize"
      :layout="resolvedLayout"
      :limit="config.limit ?? 3"
      :ring="Boolean(config.ring)"
      :fallback="fallbackText"
      :preview="config.preview !== false"
      :title="labelText"
    />
  </InfolistEntryShell>
</template>
