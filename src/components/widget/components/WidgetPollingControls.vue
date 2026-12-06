<script setup lang="ts">
import { Pause, Play, RefreshCw } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import type { WidgetPollingHandle } from '../composables/useWidgetPolling'
import { m } from '@/paraglide/messages'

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
</script>

<template>
  <Button
    v-if="polling.isEnabled.value && pausable"
    type="button"
    variant="ghost"
    :size="showLabels ? 'xs' : 'icon-xs'"
    :aria-label="polling.isPaused.value ? m.widget_resume_polling() : m.widget_pause_polling()"
    @click="polling.togglePause"
  >
    <Play v-if="polling.isPaused.value" :data-icon="showLabels ? 'inline-start' : undefined" />
    <Pause v-else :data-icon="showLabels ? 'inline-start' : undefined" />
    <span v-if="showLabels">{{ polling.isPaused.value ? m.widget_polling_paused() : m.widget_polling_live() }}</span>
  </Button>

  <Button
    v-if="showRefresh"
    type="button"
    :variant="showLabels ? 'outline' : 'ghost'"
    :size="showLabels ? 'xs' : 'icon-xs'"
    :disabled="polling.isRefreshing.value"
    :aria-label="m.widget_refresh()"
    @click="polling.triggerRefresh"
  >
    <RefreshCw
      :data-icon="showLabels ? 'inline-start' : undefined"
      :class="cn(polling.isRefreshing.value && 'animate-spin')"
    />
    <span v-if="showLabels">{{ m.widget_refresh() }}</span>
  </Button>
</template>
