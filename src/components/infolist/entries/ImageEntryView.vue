<script setup lang="ts">
import { computed } from 'vue'
import { compact } from 'es-toolkit/array'
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '@/components/ui/avatar'
import { cn } from 'cn'
import { resolveInfoText } from '../factories'
import type { ImageEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const props = defineProps<{
  config: ImageEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const urls = computed(() =>
  Array.isArray(props.value)
    ? compact(props.value.map(String))
    : props.value
      ? [String(props.value)]
      : [],
)

const limit = computed(() => props.config.limit ?? 3)
const visibleUrls = computed(() => urls.value.slice(0, limit.value))
const overflow = computed(() => Math.max(urls.value.length - visibleUrls.value.length, 0))
const altText = computed(() =>
  typeof props.config.alt === 'function'
    ? props.config.alt(props.record)
    : (props.config.alt ?? ''),
)
const fallbackText = computed(() =>
  typeof props.config.fallback === 'function'
    ? props.config.fallback(props.record)
    : (props.config.fallback ?? ''),
)
const shapeClass = computed(() =>
  props.config.circular ? undefined : 'rounded-md after:rounded-md',
)
</script>

<template>
  <InfolistEntryShell
    :label="resolveInfoText(config.label)"
    :hint="resolveInfoText(config.hint)"
    :align="config.align"
    :hide-label="hideLabel"
  >
    <span v-if="visibleUrls.length === 0 && !fallbackText" class="text-muted-foreground">
      {{ resolveInfoText(config.placeholder) || '—' }}
    </span>

    <AvatarGroup v-else-if="Array.isArray(value) && config.stacked !== false">
      <Avatar
        v-for="(src, idx) in visibleUrls"
        :key="idx"
        :size="config.avatarSize ?? 'sm'"
        :class="cn('ring-2 ring-background', shapeClass)"
      >
        <AvatarImage
          :src="src"
          :alt="altText"
          :class="!config.circular ? 'rounded-md' : undefined"
        />
        <AvatarFallback :class="!config.circular ? 'rounded-md' : undefined">
          {{ fallbackText }}
        </AvatarFallback>
      </Avatar>
      <AvatarGroupCount v-if="overflow > 0">+{{ overflow }}</AvatarGroupCount>
    </AvatarGroup>

    <Avatar v-else :size="config.avatarSize ?? 'default'" :class="shapeClass">
      <AvatarImage
        v-if="visibleUrls[0]"
        :src="visibleUrls[0]"
        :alt="altText"
        :class="!config.circular ? 'rounded-md' : undefined"
      />
      <AvatarFallback :class="!config.circular ? 'rounded-md' : undefined">
        {{ fallbackText }}
      </AvatarFallback>
    </Avatar>
  </InfolistEntryShell>
</template>
