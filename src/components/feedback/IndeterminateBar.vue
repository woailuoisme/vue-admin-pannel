<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

const { class: className = undefined } = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div aria-hidden="true" :class="cn('pointer-events-none h-0.5 overflow-hidden bg-primary/15', className)">
    <div class="indeterminate-bar-runner h-full w-2/5 bg-primary" />
  </div>
</template>

<style scoped>
.indeterminate-bar-runner {
  animation: progress-slide 1.1s ease-in-out infinite;
}

@keyframes progress-slide {
  0% {
    transform: translateX(-100%);
  }
  50% {
    transform: translateX(120%);
  }
  100% {
    transform: translateX(300%);
  }
}
</style>
