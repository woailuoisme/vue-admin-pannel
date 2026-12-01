<script setup lang="ts">
import { Pause, Play, RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import type { WidgetPollingHandle } from '../composables/useWidgetPolling'

const {
  polling,
  pausable = true,
  showRefresh = false,
  showLabels = false,
} = defineProps<{
  polling: WidgetPollingHandle
  pausable?: boolean
  showRefresh?: boolean
  showLabels?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <Button
    v-if="polling.isEnabled.value && pausable"
    type="button"
    variant="ghost"
    :size="showLabels ? 'xs' : 'icon-xs'"
    :aria-label="polling.isPaused.value ? t('widget.resumePolling') : t('widget.pausePolling')"
    @click="polling.togglePause"
  >
    <Play v-if="polling.isPaused.value" :data-icon="showLabels ? 'inline-start' : undefined" />
    <Pause v-else :data-icon="showLabels ? 'inline-start' : undefined" />
    <span v-if="showLabels">{{
      polling.isPaused.value ? t('widget.pollingPaused') : t('widget.pollingLive')
    }}</span>
  </Button>

  <Button
    v-if="showRefresh"
    type="button"
    :variant="showLabels ? 'outline' : 'ghost'"
    :size="showLabels ? 'xs' : 'icon-xs'"
    :disabled="polling.isRefreshing.value"
    :aria-label="t('widget.refresh')"
    @click="polling.triggerRefresh"
  >
    <RefreshCw
      :data-icon="showLabels ? 'inline-start' : undefined"
      :class="cn(polling.isRefreshing.value && 'animate-spin')"
    />
    <span v-if="showLabels">{{ t('widget.refresh') }}</span>
  </Button>
</template>
