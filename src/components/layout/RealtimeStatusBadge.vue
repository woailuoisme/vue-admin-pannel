<script setup lang="ts">
import { computed } from 'vue'
import { Radio } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { StatusDot, type StatusDotTone } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { useCentrifuge } from '@/composables/useCentrifuge'
import type { RealtimeConnectionState } from '@/types/realtime'

const STATE_META: Record<RealtimeConnectionState, { tone: StatusDotTone; labelKey: string }> = {
  connected: { tone: 'success', labelKey: 'realtime.status.connected' },
  connecting: { tone: 'warning', labelKey: 'realtime.status.connecting' },
  disconnected: { tone: 'danger', labelKey: 'realtime.status.disconnected' },
  idle: { tone: 'neutral', labelKey: 'realtime.status.idle' },
}

const router = useRouter()
const { t } = useI18n()
const { state, endpoint, clientId } = useCentrifuge()

const meta = computed(() => STATE_META[state.value])
const statusLabel = computed(() => t(meta.value.labelKey))
const tooltipText = computed(() => {
  const detail = endpoint.value ? `${statusLabel.value} (${endpoint.value})` : statusLabel.value
  return clientId.value ? `${detail} · ${clientId.value}` : detail
})

function openRealtimeShowcase() {
  void router.push('/showcase/realtime')
}
</script>

<template>
  <SafeTooltip :content="tooltipText">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="gap-2 px-2"
      :aria-label="tooltipText"
      data-test="realtime-status-badge"
      @click="openRealtimeShowcase"
    >
      <StatusDot :tone="meta.tone" />
      <Radio data-icon="inline-start" class="text-muted-foreground lg:hidden" />
      <span class="hidden text-xs text-muted-foreground lg:inline">{{ statusLabel }}</span>
    </Button>
  </SafeTooltip>
</template>
