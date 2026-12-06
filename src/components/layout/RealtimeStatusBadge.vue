<script setup lang="ts">
import { computed } from 'vue'
import { Radio } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { StatusDot, type StatusDotTone } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { useCentrifuge } from '@/composables/useCentrifuge'
import { m } from '@/paraglide/messages'
import type { RealtimeConnectionState } from '@/types/realtime'

const STATE_META: Record<RealtimeConnectionState, { tone: StatusDotTone; label: () => string }> = {
  connected: { tone: 'success', label: () => m.realtime_status_connected() },
  connecting: { tone: 'warning', label: () => m.realtime_status_connecting() },
  disconnected: { tone: 'danger', label: () => m.realtime_status_disconnected() },
  idle: { tone: 'neutral', label: () => m.realtime_status_idle() },
}

const { state, endpoint, clientId } = useCentrifuge()

const meta = computed(() => STATE_META[state.value])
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
