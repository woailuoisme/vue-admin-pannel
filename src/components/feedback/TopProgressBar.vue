<script setup lang="ts">
import { computed, onScopeDispose, shallowRef } from 'vue'
import { useIsFetching } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'
import { useDelayedLoading } from '@/composables/useDelayedLoading'

const router = useRouter()
const activeFetchingCount = useIsFetching()
const isNavigating = shallowRef(false)

const removeBeforeHook = router.beforeEach(() => {
  isNavigating.value = true
})
const removeAfterHook = router.afterEach(() => {
  isNavigating.value = false
})
const removeErrorHook = router.onError(() => {
  isNavigating.value = false
})

onScopeDispose(() => {
  removeBeforeHook()
  removeAfterHook()
  removeErrorHook()
})

const isBusy = computed(() => isNavigating.value || activeFetchingCount.value > 0)
const showBar = useDelayedLoading(isBusy, { delayMs: 120, minDurationMs: 220 })
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-150"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-200"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="showBar"
      aria-hidden="true"
      data-slot="top-progress-bar"
      class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-primary/15"
    >
      <div class="h-full w-2/5 animate-[progress-slide_1.1s_ease-in-out_infinite] bg-primary" />
    </div>
  </Transition>
</template>

<style scoped>
@keyframes progress-slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(320%);
  }
}
</style>
