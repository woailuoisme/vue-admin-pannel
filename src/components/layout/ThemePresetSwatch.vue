<script setup lang="ts">
const { swatches } = defineProps<{
  swatches: readonly [string, string, string]
}>()
</script>

<template>
  <span class="inline-flex h-4 w-7 shrink-0 overflow-hidden rounded-full ring-1 ring-border" aria-hidden="true">
    <span v-for="(color, idx) in swatches" :key="idx" class="h-full flex-1" :style="{ backgroundColor: color }" />
  </span>
</template>
