<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { MapPin } from '@lucide/vue'
import { MapLocationPicker, type MapPickedLocation } from '@/components/map'
import { Button } from '@/components/ui/button'
import { getLocationPresets } from './logistics-geo'
import { m } from '@/paraglide/messages'

const emit = defineEmits<{
  selectAddress: [address: string]
}>()

const pickerOpen = shallowRef(false)
const pickedLocation = shallowRef<MapPickedLocation | null>(null)
const locationPresets = computed(() => getLocationPresets())

function handleLocationPick(loc: MapPickedLocation | null) {
  pickedLocation.value = loc
  if (loc?.address) {
    emit('selectAddress', loc.address)
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <Button type="button" variant="outline" size="sm" class="self-start" @click="pickerOpen = !pickerOpen">
      <MapPin data-icon="inline-start" />
      {{ pickerOpen ? m.orders_form_pick_location_toggle_hide() : m.orders_form_pick_location_toggle_show() }}
    </Button>

    <MapLocationPicker
      v-if="pickerOpen"
      :model-value="pickedLocation"
      :presets="locationPresets"
      height-class="h-[220px]"
      @update:model-value="handleLocationPick"
    />
  </div>
</template>
