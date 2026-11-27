<script setup lang="ts" generic="TContext = void">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { SchemaForm } from '@/components/form'
import {
  AdaptiveOverlay,
  resolveOverlayOptions,
  type ResolvedOverlayOptions,
} from '@/components/overlay'
import { resolveActionValue } from './defineAction'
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
  Boolean(modalConfig.value?.schema.some((node) => node.kind === 'wizard')),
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
  <AlertDialog
    :open="runner.confirmOpen.value"
    @update:open="(val) => (runner.confirmOpen.value = val)"
  >
    <AlertDialogContent v-if="confirmAction">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            resolveActionValue(confirmAction.confirmTitle, confirmCtx) ||
            (isDestructiveConfirm ? t('actions.confirmDelete') : t('actions.confirmAction'))
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            resolveActionValue(confirmAction.confirmDescription, confirmCtx) ||
            (isDestructiveConfirm ? t('actions.deletePrompt') : t('actions.confirmPrompt'))
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel :disabled="runner.isConfirmPending.value">
          {{ t('actions.cancel') }}
        </AlertDialogCancel>
        <!-- 使用 Button 保留异步确认期间弹窗打开与 Spinner 态，待 confirmExecute 结束后关闭 -->
        <Button
          data-slot="alert-dialog-action"
          type="button"
          :variant="isDestructiveConfirm ? 'destructive' : 'default'"
          :disabled="runner.isConfirmPending.value"
          @click="handleConfirmClick"
        >
          <Spinner v-if="runner.isConfirmPending.value" data-icon="inline-start" />
          {{
            resolveActionValue(confirmAction.confirmLabel, confirmCtx) ||
            resolveActionValue(confirmAction.label, confirmCtx) ||
            t('actions.confirm')
          }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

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
