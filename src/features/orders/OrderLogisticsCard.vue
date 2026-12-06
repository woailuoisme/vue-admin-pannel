<script setup lang="ts">
import { computed } from 'vue'
import { computeRouteDistanceKm, MapCanvas, MapLocationCard, MapRouteLayer } from '@/components/map'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ORDER_STATUS_CATALOG } from './status'
import { resolveOrderLogisticsTrace } from './logistics-geo'
import type { OrderDetail } from './api'
import { m } from '@/paraglide/messages'

const { record } = defineProps<{
  record: OrderDetail
}>()

const logisticsTrace = computed(() => resolveOrderLogisticsTrace(record))
const routeDistanceKm = computed(() => computeRouteDistanceKm(logisticsTrace.value.routeCoordinates))
</script>

<template>
  <MapLocationCard
    v-if="record.status === 'cancelled'"
    :title="m.orders_detail_shipping_address()"
    :address="record.shippingAddress"
    :coordinates="logisticsTrace.destination"
    :badge="ORDER_STATUS_CATALOG.getLabel(record.status)"
    tone="danger"
    height-class="h-[200px]"
  />

  <Card v-else class="overflow-hidden">
    <CardHeader class="pb-3">
      <CardTitle class="text-sm">{{ m.orders_detail_logistics_title() }}</CardTitle>
      <CardDescription class="text-xs">
        {{ m.orders_detail_logistics_desc() }}
      </CardDescription>
      <CardAction class="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" class="font-mono text-[11px] tabular-nums">
          {{ m.orders_detail_logistics_distance({ km: routeDistanceKm.toFixed(1) }) }}
        </Badge>
        <Badge variant="secondary" class="text-[11px] tabular-nums">
          {{
            m.orders_detail_logistics_progress({
              percent: Math.round(logisticsTrace.progress * 100),
            })
          }}
        </Badge>
      </CardAction>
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
          :end-label="m.orders_detail_logistics_destination()"
        />
      </MapCanvas>
    </CardContent>
  </Card>
</template>
