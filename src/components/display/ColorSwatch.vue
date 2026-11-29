<script setup lang="ts">
const { color, showLabel = true } = defineProps<{
  color: string
  showLabel?: boolean
}>()
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <span
      class="size-5 shrink-0 rounded-md border border-border shadow-xs"
      :style="{ backgroundColor: color }"
      aria-hidden="true"
    />
    <span v-if="showLabel" class="font-mono text-xs">{{ color }}</span>
  </span>
</template>
