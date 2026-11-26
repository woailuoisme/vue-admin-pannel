<script setup lang="ts" generic="TContext = void">
import { computed, shallowRef, watch } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { SchemaForm } from '@/components/form'
import { resolveActionValue } from './defineAction'
import type { ActionRunner } from './useActionRunner'

const props = defineProps<{
  runner: ActionRunner<TContext>
}>()

const { t } = useI18n()
const [DefineModalForm, ReuseModalForm] = createReusableTemplate()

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

// Keep the container type stable while close animations run after modalState resets to null
const lastSlideOver = shallowRef(false)
watch(
  modalConfig,
  (cfg) => {
    if (cfg) {
      lastSlideOver.value = Boolean(cfg.slideOver)
    }
  },
  { immediate: true },
)
const isSlideOver = computed(() =>
  modalConfig.value ? Boolean(modalConfig.value.slideOver) : lastSlideOver.value,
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
  <DefineModalForm>
    <SchemaForm
      v-if="modalMounted && modalConfig"
      :key="`${modalMounted.action.key}-${runner.modalInstanceKey.value}`"
      :schema="modalConfig.schema"
      :validation-schema="modalConfig.validationSchema"
      :default-values="modalDefaultValues"
      :on-submit="(values) => runner.submitModal(values)"
    >
      <template #footer="{ isSubmitting }">
        <div class="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            :disabled="isSubmitting"
            @click="runner.modalOpen.value = false"
          >
            {{ t('actions.cancel') }}
          </Button>
          <Button type="submit" :disabled="isSubmitting">
            <Spinner v-if="isSubmitting" data-icon="inline-start" />
            {{ resolveActionValue(modalConfig.submitLabel, modalCtx) || t('actions.save') }}
          </Button>
        </div>
      </template>
    </SchemaForm>
  </DefineModalForm>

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

  <Sheet
    v-if="isSlideOver"
    :open="runner.modalOpen.value"
    @update:open="(val) => (runner.modalOpen.value = val)"
  >
    <SheetContent v-if="modalConfig" class="sm:max-w-lg overflow-y-auto">
      <SheetHeader>
        <SheetTitle class="flex items-center gap-2">
          <span>{{ resolveActionValue(modalConfig.title, modalCtx) }}</span>
          <Badge v-if="modalBadgeText" variant="secondary">{{ modalBadgeText }}</Badge>
        </SheetTitle>
        <SheetDescription v-if="modalConfig.description">
          {{ resolveActionValue(modalConfig.description, modalCtx) }}
        </SheetDescription>
      </SheetHeader>

      <div class="flex-1 px-4 pb-4">
        <ReuseModalForm />
      </div>
    </SheetContent>
  </Sheet>

  <Dialog
    v-else
    :open="runner.modalOpen.value"
    @update:open="(val) => (runner.modalOpen.value = val)"
  >
    <DialogContent v-if="modalConfig" class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-2">
          <span>{{ resolveActionValue(modalConfig.title, modalCtx) }}</span>
          <Badge v-if="modalBadgeText" variant="secondary">{{ modalBadgeText }}</Badge>
        </DialogTitle>
        <DialogDescription v-if="modalConfig.description">
          {{ resolveActionValue(modalConfig.description, modalCtx) }}
        </DialogDescription>
      </DialogHeader>

      <ReuseModalForm />
    </DialogContent>
  </Dialog>
</template>
