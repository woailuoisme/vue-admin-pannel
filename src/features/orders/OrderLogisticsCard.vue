<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { computeRouteDistanceKm, MapCanvas, MapLocationCard, MapRouteLayer } from '@/components/map'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { resolveOrderLogisticsTrace } from './logistics-geo'
import type { OrderDetail } from './resource'

const { record } = defineProps<{
  record: OrderDetail
}>()

const { t, locale } = useI18n()

const logisticsTrace = computed(() => {
  void locale.value
  return resolveOrderLogisticsTrace(record)
})
const routeDistanceKm = computed(() => computeRouteDistanceKm(logisticsTrace.value.routeCoordinates))
</script>

<template>
  <MapLocationCard
    v-if="record.status === 'cancelled'"
    :title="t('orders.detail.shippingAddress')"
    :address="record.shippingAddress"
    :coordinates="logisticsTrace.destination"
    :badge="t(`orders.status.${record.status}`)"
    tone="danger"
    height-class="h-[200px]"
  />

  <Card v-else class="overflow-hidden">
    <CardHeader class="flex flex-wrap items-start justify-between gap-2 pb-3">
      <div class="flex flex-col gap-0.5">
        <CardTitle class="text-sm">{{ t('orders.detail.logisticsTitle') }}</CardTitle>
        <CardDescription class="text-xs">
          {{ t('orders.detail.logisticsDesc') }}
        </CardDescription>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" class="font-mono text-[11px] tabular-nums">
          {{ t('orders.detail.logisticsDistance', { km: routeDistanceKm.toFixed(1) }) }}
        </Badge>
        <Badge variant="secondary" class="text-[11px] tabular-nums">
          {{
            t('orders.detail.logisticsProgress', {
              percent: Math.round(logisticsTrace.progress * 100),
            })
          }}
        </Badge>
      </div>
    </CardHeader>
    <CardContent class="p-0">
      <MapCanvas
        :center="logisticsTrace.destination"
        :fit-coordinates="logisticsTrace.routeCoordinates"
        :fit-padding="40"
        height-class="h-[220px]"
        :show-fullscreen="false"
        :show-scale="false"
        class="rounded-none border-0 border-t"
      >
        <MapRouteLayer
          :coordinates="logisticsTrace.routeCoordinates"
          :progress="logisticsTrace.progress"
          :active="record.status === 'shipped'"
          :start-label="logisticsTrace.originHub.region"
          :end-label="t('orders.detail.logisticsDestination')"
        />
      </MapCanvas>
    </CardContent>
  </Card>
</template>
