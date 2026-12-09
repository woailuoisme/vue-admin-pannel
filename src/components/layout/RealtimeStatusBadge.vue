<script setup lang="ts">
import { computed } from 'vue'
import { Radio } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { StatusDot } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { useRealtime } from '@/composables/useRealtime'
import { REALTIME_CONNECTION_STATE_META } from './realtime-meta'

const { state, endpoint, clientId } = useRealtime()

const meta = computed(() => REALTIME_CONNECTION_STATE_META[state.value])
const statusLabel = computed(() => meta.value.label())
const tooltipText = computed(() => {
  const detail = endpoint.value ? `${statusLabel.value} (${endpoint.value})` : statusLabel.value
  return clientId.value ? `${detail} · ${clientId.value}` : detail
})
</script>

<template>
  <SafeTooltip :content="tooltipText">
    <Button variant="ghost" size="sm" as-child :aria-label="tooltipText" data-test="realtime-status-badge">
      <RouterLink to="/showcase/realtime">
        <Radio class="text-muted-foreground lg:hidden" />
        <StatusDot :tone="meta.tone" />
        <span class="hidden text-xs text-muted-foreground lg:inline">{{ statusLabel }}</span>
      </RouterLink>
    </Button>
  </SafeTooltip>
</template>
