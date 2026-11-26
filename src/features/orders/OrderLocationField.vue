<script setup lang="ts">
import { shallowRef } from 'vue'
import { MapPin } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useFormSchemaContext } from '@/components/form'
import { MapLocationPicker, type MapPickedLocation } from '@/components/map'
import { Button } from '@/components/ui/button'
import { getLocationPresets } from './logistics-geo'

const { t } = useI18n()
const formContext = useFormSchemaContext()
const pickerOpen = shallowRef(false)
const pickedLocation = shallowRef<MapPickedLocation | null>(null)
const locationPresets = getLocationPresets()

function handleLocationPick(loc: MapPickedLocation | null) {
  pickedLocation.value = loc
  if (loc?.address) {
    formContext.setFieldValue('shippingAddress', loc.address)
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="self-start"
      @click="pickerOpen = !pickerOpen"
    >
      <MapPin data-icon="inline-start" />
      {{
        pickerOpen
          ? t('orders.form.pickLocationToggleHide')
          : t('orders.form.pickLocationToggleShow')
      }}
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
