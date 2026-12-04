<script setup lang="ts">
import { computed } from 'vue'
import { Check, Copy, ExternalLink, MapPin } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { cn } from 'cn'
import { buildMapExternalNavUrl, formatLngLat } from './geo'
import MapCanvas from './MapCanvas.vue'
import MapRichMarker from './MapRichMarker.vue'
import type { LngLatTuple, MapTone } from './types'

export interface MapLocationCardProps {
  title: string
  subtitle?: string
  address?: string
  coordinates: LngLatTuple
  badge?: string
  tone?: MapTone
  zoom?: number
  heightClass?: string
  class?: string
}

const {
  title,
  subtitle = undefined,
  address = undefined,
  coordinates,
  badge = undefined,
  tone = 'primary',
  zoom = 12,
  heightClass = 'h-[220px]',
  class: className = undefined,
} = defineProps<MapLocationCardProps>()

const { t } = useI18n()
const { copyText, copied } = useCopyWithToast()
const externalNavUrl = computed(() => buildMapExternalNavUrl(coordinates, zoom))

function copyCoords() {
  void copyText(formatLngLat(coordinates, 6), t('map.copiedCoords'))
}
</script>

<template>
  <Card :class="cn('overflow-hidden', className)" data-slot="map-location-card">
    <CardHeader class="pb-3">
      <div class="flex min-w-0 items-center gap-2">
        <MapPin class="size-4 shrink-0 text-primary" />
        <CardTitle class="truncate text-sm">{{ title }}</CardTitle>
        <Badge v-if="badge" variant="secondary" class="shrink-0 text-[10px]">
          {{ badge }}
        </Badge>
      </div>
      <CardDescription v-if="address || subtitle" class="truncate text-xs">
        {{ address ?? subtitle }}
      </CardDescription>

      <CardAction class="flex items-center gap-1">
        <SafeTooltip :content="t('map.copyCoords')">
          <Button type="button" size="icon-xs" variant="ghost" :aria-label="t('map.copyCoords')" @click="copyCoords">
            <Check v-if="copied" class="text-chart-2" />
            <Copy v-else />
          </Button>
        </SafeTooltip>
        <SafeTooltip :content="t('map.openExternal')">
          <Button size="icon-xs" variant="ghost" :aria-label="t('map.openExternal')" as-child>
            <a :href="externalNavUrl" target="_blank" rel="noopener noreferrer">
              <ExternalLink />
            </a>
          </Button>
        </SafeTooltip>
      </CardAction>
    </CardHeader>

    <CardContent class="p-0">
      <MapCanvas
        :center="coordinates"
        :zoom="zoom"
        :height-class="heightClass"
        :show-fullscreen="false"
        :show-scale="false"
        class="rounded-none border-0 border-t"
      >
        <MapRichMarker
          :coordinates="coordinates"
          :title="title"
          :address="address"
          :badge="badge"
          :tone="tone"
          variant="pin"
        />
        <slot></slot>
      </MapCanvas>
    </CardContent>
  </Card>
</template>
