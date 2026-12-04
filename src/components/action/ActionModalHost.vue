<script setup lang="ts" generic="TContext = void">
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ConfirmDialog } from '@/components/feedback'
import FormOverlay from '@/components/form/FormOverlay.vue'
import type { FormValues } from '@/components/form/types'
import { resolveOverlayOptions, type ResolvedOverlayOptions } from '@/components/overlay'
import { resolveActionValue } from './builders'
import type { ActionRunner, MountedActionState } from './useActionRunner'

const { runner } = defineProps<{
  runner: ActionRunner<TContext>
}>()

const { t } = useI18n()

/** 仅保留最近一次非空状态快照，使关闭退场动画期间弹窗文案稳定不闪烁，同时允许 computed 响应语言切换 */
function useLastNonNull<T>(source: () => T | null) {
  const snapshot = shallowRef<T | null>(null)
  watch(
    source,
    (value) => {
      if (value !== null) {
        snapshot.value = value
      }
    },
    { immediate: true },
  )
  return computed(() => source() ?? snapshot.value)
}

const activeConfirm = useLastNonNull<MountedActionState<TContext>>(() => runner.confirmState.value)
const confirmAction = computed(() => activeConfirm.value?.action ?? null)
const confirmCtx = computed(() => activeConfirm.value?.context as TContext)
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

const activeModal = useLastNonNull<MountedActionState<TContext>>(() => runner.modalState.value)
const modalConfig = computed(() => activeModal.value?.action.modal ?? null)
const modalCtx = computed(() => activeModal.value?.context as TContext)
const modalDefaultValues = computed<FormValues>(() => {
  if (!modalConfig.value?.defaultValues || !runner.modalState.value) return {}
  return modalConfig.value.defaultValues(modalCtx.value)
})

const modalOverlayOptions = computed<ResolvedOverlayOptions | undefined>(() =>
  modalConfig.value ? resolveOverlayOptions(modalConfig.value) : undefined,
)
const modalTitle = computed(() =>
  modalConfig.value ? (resolveActionValue(modalConfig.value.title, modalCtx.value) ?? '') : '',
)
const modalDescription = computed(() =>
  modalConfig.value?.description ? resolveActionValue(modalConfig.value.description, modalCtx.value) : undefined,
)
const modalBadgeText = computed(() =>
  activeModal.value ? resolveActionValue(activeModal.value.action.badge, modalCtx.value) : undefined,
)
const modalSubmitLabel = computed(() =>
  modalConfig.value ? resolveActionValue(modalConfig.value.submitLabel, modalCtx.value) : undefined,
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
    :form-key="
      runner.modalState.value ? `${runner.modalState.value.action.key}-${runner.modalInstanceKey.value}` : undefined
    "
    :title="modalTitle"
    :description="modalDescription"
    :badge="modalBadgeText"
    :options="modalOverlayOptions"
    :schema="modalConfig?.schema ?? []"
    :validation-schema="modalConfig?.validationSchema"
    :default-values="modalDefaultValues"
    :submit-label="modalSubmitLabel"
    :busy="runner.isModalPending.value"
    :on-submit="(values) => runner.submitModal(values)"
    @update:open="(val) => (runner.modalOpen.value = val)"
  />
</template>
