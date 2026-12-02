<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useOnline } from '@vueuse/core'
import { RefreshCw, Wifi, WifiOff } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { tryUseQueryClient } from '@/components/resource'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

const { class: className = undefined } = defineProps<{
  class?: HTMLAttributes['class']
}>()

const { t } = useI18n()
const isOnline = useOnline()
const queryClient = tryUseQueryClient()

const showRestored = shallowRef(false)
let restoreTimer: ReturnType<typeof setTimeout> | null = null

function clearRestoreTimer() {
  if (restoreTimer !== null) {
    clearTimeout(restoreTimer)
    restoreTimer = null
  }
}

watch(isOnline, (nextOnline, prevOnline) => {
  clearRestoreTimer()
  if (!nextOnline) {
    showRestored.value = false
    return
  }
  if (prevOnline === false) {
    showRestored.value = true
    restoreTimer = setTimeout(() => {
      showRestored.value = false
      restoreTimer = null
    }, 3000)
  }
})

onBeforeUnmount(() => {
  clearRestoreTimer()
})

const visible = computed(() => !isOnline.value || showRestored.value)

async function handleRefreshNow() {
  clearRestoreTimer()
  showRestored.value = false
  await queryClient?.invalidateQueries({ refetchType: 'active' })
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="-translate-y-1 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="-translate-y-1 opacity-0"
  >
    <div v-if="visible" data-slot="network-status-banner" :class="className">
      <Alert v-if="!isOnline" variant="destructive">
        <WifiOff />
        <AlertTitle>{{ t('network.offlineTitle') }}</AlertTitle>
        <AlertDescription>{{ t('network.offlineDesc') }}</AlertDescription>
      </Alert>

      <Alert v-else>
        <Wifi class="text-primary" />
        <AlertTitle>{{ t('network.restored') }}</AlertTitle>
        <AlertAction>
          <Button type="button" variant="outline" size="xs" @click="handleRefreshNow">
            <RefreshCw data-icon="inline-start" />
            {{ t('network.refreshNow') }}
          </Button>
        </AlertAction>
      </Alert>
    </div>
  </Transition>
</template>
