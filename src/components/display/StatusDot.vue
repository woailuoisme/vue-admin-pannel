<script setup lang="ts">
import { cn } from 'cn'
import { STATUS_DOT_CLASSES, type StatusDotTone } from './status-tone'

const { tone, class: className = undefined } = defineProps<{
  tone: StatusDotTone
  class?: string
}>()
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn('inline-block size-2 shrink-0 rounded-full', STATUS_DOT_CLASSES[tone], className)"
  />
</template>
