<script setup lang="ts" generic="TContext = void">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ConfirmDialog } from '@/components/feedback'
import { hasWizardNode, SchemaForm } from '@/components/form'
import {
  AdaptiveOverlay,
  resolveOverlayOptions,
  type ResolvedOverlayOptions,
} from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { resolveActionValue } from './Action'
import type { ActionRunner } from './useActionRunner'

const props = defineProps<{
  runner: ActionRunner<TContext>
}>()

const { t } = useI18n()

const formRef = useTemplateRef<{
  submit: () => Promise<void>
  isDirty: boolean
  isSubmitting: boolean
}>('actionFormRef')

const confirmAction = computed(() => props.runner.confirmState.value?.action ?? null)
const confirmCtx = computed(() => props.runner.confirmState.value?.context as TContext)
const isDestructiveConfirm = computed(() => confirmAction.value?.variant === 'destructive')

const confirmTitleText = computed(() => {
  if (!confirmAction.value) return ''
  return (
    resolveActionValue(confirmAction.value.confirmTitle, confirmCtx.value) ||
    (isDestructiveConfirm.value ? t('actions.confirmDelete') : t('actions.confirmAction'))
  )
})

const confirmDescriptionText = computed(() => {
  if (!confirmAction.value) return ''
  return (
    resolveActionValue(confirmAction.value.confirmDescription, confirmCtx.value) ||
    (isDestructiveConfirm.value ? t('actions.deletePrompt') : t('actions.confirmPrompt'))
  )
})

const confirmButtonLabel = computed(() => {
  if (!confirmAction.value) return t('actions.confirm')
  return (
    resolveActionValue(confirmAction.value.confirmLabel, confirmCtx.value) ||
    resolveActionValue(confirmAction.value.label, confirmCtx.value) ||
    t('actions.confirm')
  )
})

const modalMounted = computed(() => props.runner.modalState.value)
const modalConfig = computed(() => modalMounted.value?.action.modal ?? null)
const modalCtx = computed(() => modalMounted.value?.context as TContext)
const modalDefaultValues = computed(() => {
  if (!modalConfig.value?.defaultValues || !modalMounted.value) return {}
  return modalConfig.value.defaultValues(modalCtx.value)
})
const modalBadgeText = computed(() =>
  modalMounted.value
    ? resolveActionValue(modalMounted.value.action.badge, modalCtx.value)
    : undefined,
)
const modalTitle = computed(() =>
  modalConfig.value ? (resolveActionValue(modalConfig.value.title, modalCtx.value) ?? '') : '',
)
const modalDescription = computed(() =>
  modalConfig.value?.description
    ? resolveActionValue(modalConfig.value.description, modalCtx.value)
    : undefined,
)
const hasWizard = computed(() =>
  Boolean(modalConfig.value && hasWizardNode(modalConfig.value.schema)),
)

// Keep the resolved container options stable while closing animations run after modalState resets
const cachedOverlayOptions = shallowRef<ResolvedOverlayOptions | undefined>(undefined)
watch(
  modalConfig,
  (cfg) => {
    if (cfg) {
      cachedOverlayOptions.value = resolveOverlayOptions(cfg)
    }
  },
  { immediate: true },
)

async function handleConfirmClick() {
  try {
    await props.runner.confirmExecute()
  } catch {
    // Error presentation belongs to the action handler / mutation error pipeline
  }
}
</script>

<template>
  <ConfirmDialog
    :open="runner.confirmOpen.value"
    :title="confirmTitleText"
    :description="confirmDescriptionText"
    :confirm-label="confirmButtonLabel"
    :variant="isDestructiveConfirm ? 'destructive' : 'default'"
    :pending="runner.isConfirmPending.value"
    @update:open="(val) => (runner.confirmOpen.value = val)"
    @confirm="handleConfirmClick"
  />

  <AdaptiveOverlay
    :open="runner.modalOpen.value"
    :title="modalTitle"
    :description="modalDescription"
    :badge="modalBadgeText"
    :options="cachedOverlayOptions"
    :dirty="Boolean(formRef?.isDirty)"
    :busy="Boolean(formRef?.isSubmitting || runner.isModalPending.value)"
    @update:open="(val) => (runner.modalOpen.value = val)"
  >
    <SchemaForm
      v-if="modalMounted && modalConfig"
      :key="`${modalMounted.action.key}-${runner.modalInstanceKey.value}`"
      ref="actionFormRef"
      :schema="modalConfig.schema"
      :validation-schema="modalConfig.validationSchema"
      :default-values="modalDefaultValues"
      :on-submit="(values) => runner.submitModal(values)"
      hide-submit-footer
    />

    <template v-if="modalConfig && !hasWizard" #footer="{ requestClose }">
      <Button
        type="button"
        variant="outline"
        :disabled="Boolean(formRef?.isSubmitting)"
        @click="requestClose"
      >
        {{ t('actions.cancel') }}
      </Button>
      <Button type="button" :disabled="Boolean(formRef?.isSubmitting)" @click="formRef?.submit()">
        <Spinner v-if="formRef?.isSubmitting" data-icon="inline-start" />
        {{ resolveActionValue(modalConfig.submitLabel, modalCtx) || t('actions.save') }}
      </Button>
    </template>
  </AdaptiveOverlay>
</template>
