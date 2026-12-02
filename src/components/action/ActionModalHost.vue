<script setup lang="ts" generic="TContext = void">
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ConfirmDialog } from '@/components/feedback'
import FormOverlay from '@/components/form/FormOverlay.vue'
import type { FormValues } from '@/components/form/types'
import { resolveOverlayOptions, type ResolvedOverlayOptions } from '@/components/overlay'
import { resolveActionValue } from './Action'
import type { ActionRunner } from './useActionRunner'

const { runner } = defineProps<{
  runner: ActionRunner<TContext>
}>()

const { t } = useI18n()

const confirmAction = computed(() => runner.confirmState.value?.action ?? null)
const confirmCtx = computed(() => runner.confirmState.value?.context as TContext)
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

const modalMounted = computed(() => runner.modalState.value)
const modalConfig = computed(() => modalMounted.value?.action.modal ?? null)
const modalCtx = computed(() => modalMounted.value?.context as TContext)
const modalDefaultValues = computed<FormValues>(() => {
  if (!modalConfig.value?.defaultValues || !modalMounted.value) return {}
  return modalConfig.value.defaultValues(modalCtx.value)
})
// Keep container options and header copy stable while closing animations run after modalState resets
const cachedOverlayOptions = shallowRef<ResolvedOverlayOptions | undefined>(undefined)
const cachedTitle = shallowRef('')
const cachedDescription = shallowRef<string | undefined>(undefined)
const cachedBadgeText = shallowRef<string | undefined>(undefined)
const cachedSubmitLabel = shallowRef<string | undefined>(undefined)

watch(
  [modalConfig, modalCtx, modalMounted],
  ([cfg, ctx, mounted]) => {
    if (cfg && mounted) {
      cachedOverlayOptions.value = resolveOverlayOptions(cfg)
      cachedTitle.value = resolveActionValue(cfg.title, ctx) ?? ''
      cachedDescription.value = cfg.description ? resolveActionValue(cfg.description, ctx) : undefined
      cachedBadgeText.value = resolveActionValue(mounted.action.badge, ctx)
      cachedSubmitLabel.value = resolveActionValue(cfg.submitLabel, ctx)
    }
  },
  { immediate: true },
)

async function handleConfirmClick() {
  try {
    await runner.confirmExecute()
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

  <FormOverlay
    :open="runner.modalOpen.value"
    :form-key="modalMounted ? `${modalMounted.action.key}-${runner.modalInstanceKey.value}` : undefined"
    :title="cachedTitle"
    :description="cachedDescription"
    :badge="cachedBadgeText"
    :options="cachedOverlayOptions"
    :schema="modalConfig?.schema ?? []"
    :validation-schema="modalConfig?.validationSchema"
    :default-values="modalDefaultValues"
    :submit-label="cachedSubmitLabel"
    :busy="runner.isModalPending.value"
    :on-submit="(values) => runner.submitModal(values)"
    @update:open="(val) => (runner.modalOpen.value = val)"
  />
</template>
