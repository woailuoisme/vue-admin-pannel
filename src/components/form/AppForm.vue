<script setup lang="ts" generic="TValues extends FormValues = FormValues">
import { computed, nextTick, useTemplateRef, type HTMLAttributes } from 'vue'
import { useEventListener } from '@vueuse/core'
import { onBeforeRouteLeave } from 'vue-router'
import { tryUseRoute } from '@/router/navigation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import UnsavedChangesBar from './UnsavedChangesBar.vue'
import type { FormValues } from './types'
import { provideAppFormContext, tryUseAppFormContext, type AppFormContext } from './useAppForm'
import { m } from '@/paraglide/messages'

const {
  context = undefined,
  warnOnUnsavedChanges = false,
  submitLabel = undefined,
  hideSubmitFooter = false,
  floatingUnsavedBar = false,
  class: className = undefined,
} = defineProps<{
  context?: AppFormContext<TValues>
  warnOnUnsavedChanges?: boolean
  submitLabel?: string
  hideSubmitFooter?: boolean
  floatingUnsavedBar?: boolean
  class?: HTMLAttributes['class']
}>()

const injectedContext = tryUseAppFormContext<TValues>()
const resolvedContext = computed(() => {
  const target = context ?? injectedContext
  if (!target) {
    throw new Error('<AppForm> requires a context prop or an ancestor calling useAppForm()')
  }
  return target
})

if (context) {
  provideAppFormContext(context)
}

const formEl = useTemplateRef<HTMLFormElement>('appFormEl')
const isViewOnly = computed(() => resolvedContext.value.operation.value === 'view')

if (tryUseRoute()) {
  onBeforeRouteLeave(() => {
    if (!warnOnUnsavedChanges) return true
    if (!resolvedContext.value.isDirty.value || resolvedContext.value.isSubmitting.value) return true
    return window.confirm(m.form_unsaved_description())
  })
}

useEventListener('beforeunload', (event: BeforeUnloadEvent) => {
  if (!warnOnUnsavedChanges) return
  if (!resolvedContext.value.isDirty.value || resolvedContext.value.isSubmitting.value) return
  event.preventDefault()
  event.returnValue = ''
})

async function handleFormSubmit() {
  await resolvedContext.value.handleSubmit()
  await nextTick()
  const invalidEl = formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]:not([disabled])')
  if (invalidEl) {
    if (typeof invalidEl.scrollIntoView === 'function') {
      invalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    invalidEl.focus()
  }
}

defineExpose({
  submit: handleFormSubmit,
  reset: (next?: TValues) => resolvedContext.value.reset(next),
  setFieldValue: (name: string, val: unknown) => resolvedContext.value.setFieldValue(name, val),
  isSubmitting: computed(() => resolvedContext.value.isSubmitting.value),
  isDirty: computed(() => resolvedContext.value.isDirty.value),
  hasActiveUploads: computed(() => resolvedContext.value.hasActiveUploads.value),
  values: computed(() => resolvedContext.value.values.value),
})
</script>

<template>
  <form ref="appFormEl" :class="cn('@container flex flex-col gap-5', className)" @submit.prevent="handleFormSubmit">
    <Alert v-if="resolvedContext.submitError.value" variant="destructive">
      <AlertDescription>{{ resolvedContext.submitError.value }}</AlertDescription>
    </Alert>

    <FieldGroup>
      <slot />
    </FieldGroup>

    <slot
      name="footer"
      :is-submitting="resolvedContext.isSubmitting.value"
      :has-active-uploads="resolvedContext.hasActiveUploads.value"
      :submit="handleFormSubmit"
      :reset="resolvedContext.reset"
    >
      <div
        v-if="!hideSubmitFooter && !resolvedContext.hasWizard.value && !isViewOnly"
        class="flex items-center justify-end gap-2"
      >
        <Button type="submit" :disabled="resolvedContext.isSubmitting.value || resolvedContext.hasActiveUploads.value">
          <Spinner v-if="resolvedContext.isSubmitting.value" data-icon="inline-start" />
          {{ submitLabel || m.actions_save() }}
        </Button>
      </div>
    </slot>

    <UnsavedChangesBar
      v-if="floatingUnsavedBar && !resolvedContext.hasWizard.value && !isViewOnly"
      :dirty="resolvedContext.isDirty.value"
      :submitting="resolvedContext.isSubmitting.value"
      :disabled="resolvedContext.hasActiveUploads.value"
      :save-label="submitLabel"
      @discard="resolvedContext.reset()"
      @save="handleFormSubmit"
    />
  </form>
</template>
