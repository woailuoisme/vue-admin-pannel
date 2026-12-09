<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { AdaptiveOverlay, type OverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { provideFormOverlayHost, type FormOverlayController } from './overlay-context'
import type { FormOperation } from './types'
import { m } from '@/paraglide/messages'

const open = defineModel<boolean>('open', { default: false })

const {
  title,
  description = undefined,
  badge = undefined,
  options = undefined,
  submitLabel = undefined,
  cancelLabel = undefined,
  operation = 'create',
  formKey = 'default',
  hideFooter = false,
} = defineProps<{
  title: string
  description?: string
  badge?: string
  options?: OverlayOptions | null
  submitLabel?: string
  cancelLabel?: string
  operation?: FormOperation
  formKey?: string | number
  hideFooter?: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const controller = shallowRef<FormOverlayController | null>(null)

provideFormOverlayHost((next) => {
  controller.value = next
})

const isSubmitting = computed(() => controller.value?.isSubmitting.value ?? false)
const isDirty = computed(() => controller.value?.isDirty.value ?? false)
const hasActiveUploads = computed(() => controller.value?.hasActiveUploads.value ?? false)
const hasWizard = computed(() => controller.value?.hasWizard.value ?? false)
const isViewOnly = computed(() => operation === 'view')

const resolvedSubmitLabel = computed(() => submitLabel || m.actions_save())
const resolvedCancelLabel = computed(
  () => cancelLabel || (isViewOnly.value ? m.nav_command_hint_close() : m.actions_cancel()),
)

async function handleSubmit() {
  if (!controller.value) return
  await controller.value.submit()
}

function handleOverlayClose() {
  controller.value?.reset()
  emit('close')
}
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="title"
    :description="description"
    :badge="badge"
    :options="options"
    :dirty="isDirty"
    :busy="isSubmitting"
    @close="handleOverlayClose"
  >
    <template #default="{ requestClose, isFullscreen, isDrawer }">
      <div v-if="open" :key="formKey">
        <slot
          :request-close="requestClose"
          :is-fullscreen="isFullscreen"
          :is-drawer="isDrawer"
          :is-submitting="isSubmitting"
          :is-dirty="isDirty"
          :submit="handleSubmit"
        />
      </div>
    </template>

    <template v-if="!hideFooter && !hasWizard" #footer="{ requestClose }">
      <slot
        name="footer"
        :request-close="requestClose"
        :is-submitting="isSubmitting"
        :has-active-uploads="hasActiveUploads"
        :submit="handleSubmit"
      >
        <Button type="button" variant="outline" :disabled="isSubmitting" @click="requestClose">
          {{ resolvedCancelLabel }}
        </Button>
        <Button v-if="!isViewOnly" type="button" :disabled="isSubmitting || hasActiveUploads" @click="handleSubmit">
          <Spinner v-if="isSubmitting" data-icon="inline-start" />
          {{ resolvedSubmitLabel }}
        </Button>
      </slot>
    </template>
  </AdaptiveOverlay>
</template>
