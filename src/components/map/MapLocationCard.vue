<script setup lang="ts">
import { computed } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Check, Copy, ExternalLink, MapPin } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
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

const props = withDefaults(defineProps<MapLocationCardProps>(), {
  tone: 'primary',
  zoom: 12,
  heightClass: 'h-[220px]',
})

const { t } = useI18n()
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })
const externalNavUrl = computed(() => buildMapExternalNavUrl(props.coordinates, props.zoom))

async function copyCoords() {
  try {
    await copy(formatLngLat(props.coordinates, 6))
    notify.success(t('map.copiedCoords'))
  } catch {
    // 忽略无权限环境
  }
}
</script>

<template>
  <Card :class="cn('overflow-hidden', props.class)" data-slot="map-location-card">
    <CardHeader class="flex flex-row items-start justify-between gap-3 pb-3">
      <div class="flex min-w-0 flex-col gap-1">
        <div class="flex items-center gap-2">
          <MapPin class="size-4 shrink-0 text-primary" />
          <CardTitle class="truncate text-sm">{{ props.title }}</CardTitle>
          <Badge v-if="props.badge" variant="secondary" class="shrink-0 text-[10px]">
            {{ props.badge }}
          </Badge>
        </div>
        <CardDescription v-if="props.address || props.subtitle" class="truncate text-xs">
          {{ props.address ?? props.subtitle }}
        </CardDescription>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          :title="t('map.copyCoords')"
          @click="copyCoords"
        >
          <Check v-if="copied" class="text-emerald-500" />
          <Copy v-else />
        </Button>
        <Button size="icon-xs" variant="ghost" :title="t('map.openExternal')" as-child>
          <a :href="externalNavUrl" target="_blank" rel="noopener noreferrer">
            <ExternalLink />
          </a>
        </Button>
      </div>
    </CardHeader>

    <CardContent class="p-0">
      <MapCanvas
        :center="props.coordinates"
        :zoom="props.zoom"
        :height-class="props.heightClass"
        :show-fullscreen="false"
        :show-scale="false"
        class="rounded-none border-0 border-t"
      >
        <MapRichMarker
          :coordinates="props.coordinates"
          :title="props.title"
          :address="props.address"
          :badge="props.badge"
          :tone="props.tone"
          variant="pin"
        />
        <slot></slot>
      </MapCanvas>
    </CardContent>
  </Card>
</template>
