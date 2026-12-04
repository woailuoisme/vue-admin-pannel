<script setup lang="ts">
import { computed, inject, onScopeDispose, shallowRef } from 'vue'
import { useIsFetching } from '@tanstack/vue-query'
import { routerKey } from 'vue-router'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import IndeterminateBar from './IndeterminateBar.vue'

const router = inject(routerKey, null)
const activeFetchingCount = useIsFetching()
const isNavigating = shallowRef(false)

if (router) {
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
}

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
    <IndeterminateBar v-if="showBar" data-slot="top-progress-bar" class="fixed inset-x-0 top-0 z-50" />
  </Transition>
</template>
