<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { SchemaForm, type FormSchemaNode, type FormValues } from '@/components/form'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import type { ResourceFormConfig, ResourceFormContext, ResourceRecord } from '../types'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  // eslint-disable-next-line typescript/no-explicit-any
  config: ResourceFormConfig<any, any, any, any, any>
  editing: ResourceRecord | null
  deps: unknown
  onSubmitPayload: (payload: unknown, editingId?: string) => Promise<void>
}>()

const { t, locale } = useI18n()
const [DefineFormBody, ReuseFormBody] = createReusableTemplate<{ inSheet: boolean }>()

const formRef = useTemplateRef<{ isDirty: boolean }>('resourceFormRef')
const discardConfirmOpen = shallowRef(false)

const formCtx = computed<ResourceFormContext<unknown>>(() => ({
  t,
  locale,
  deps: props.deps,
}))

const schema = computed<FormSchemaNode<FormValues>[]>(() =>
  props.config.schema(props.editing, formCtx.value),
)

const defaultValues = computed<FormValues>(() =>
  props.config.toFormValues(props.editing, formCtx.value),
)

const modalTitle = computed(() =>
  props.editing
    ? (props.config.editTitle?.(props.editing) ?? props.config.createTitle())
    : props.config.createTitle(),
)

const submitLabel = computed(() =>
  props.editing
    ? (props.config.updateSubmitLabel?.() ?? t('actions.save'))
    : (props.config.createSubmitLabel?.() ?? t('actions.save')),
)

const isSheet = computed(() => props.config.presentation === 'sheet')
const contentClass = computed(
  () =>
    props.config.contentClass ?? (isSheet.value ? 'sm:max-w-lg overflow-y-auto' : 'sm:max-w-lg'),
)

function requestClose() {
  if (formRef.value?.isDirty) {
    discardConfirmOpen.value = true
    return
  }
  open.value = false
}

function handleOpenChange(next: boolean) {
  if (next) {
    open.value = true
    return
  }
  requestClose()
}

function confirmDiscard() {
  discardConfirmOpen.value = false
  open.value = false
}

async function handleSubmit(values: FormValues) {
  const payload =
    props.editing && props.config.toUpdatePayload
      ? props.config.toUpdatePayload(values, props.editing, formCtx.value)
      : props.config.toCreatePayload(values, formCtx.value)

  await props.onSubmitPayload(payload, props.editing?.id)
  open.value = false
}
</script>

<template>
  <DefineFormBody v-slot="{ inSheet }">
    <SchemaForm
      v-if="open"
      ref="resourceFormRef"
      :key="editing?.id ?? 'create'"
      :schema="schema"
      :default-values="defaultValues"
      :validation-schema="config.validationSchema"
      :on-submit="handleSubmit"
    >
      <template #footer="{ isSubmitting }">
        <component
          :is="inSheet ? SheetFooter : DialogFooter"
          :class="inSheet ? 'px-0 pt-2' : 'pt-2'"
        >
          <Button type="button" variant="outline" :disabled="isSubmitting" @click="requestClose">
            {{ t('actions.cancel') }}
          </Button>
          <Button type="submit" :disabled="isSubmitting">
            <Spinner v-if="isSubmitting" data-icon="inline-start" />
            {{ submitLabel }}
          </Button>
        </component>
      </template>
    </SchemaForm>
  </DefineFormBody>

  <Sheet v-if="isSheet" :open="open" @update:open="handleOpenChange">
    <SheetContent :class="contentClass">
      <SheetHeader>
        <SheetTitle>{{ modalTitle }}</SheetTitle>
        <SheetDescription v-if="config.description">
          {{ config.description() }}
        </SheetDescription>
      </SheetHeader>

      <div class="flex-1 px-4 pb-4">
        <ReuseFormBody :in-sheet="true" />
      </div>
    </SheetContent>
  </Sheet>

  <Dialog v-else :open="open" @update:open="handleOpenChange">
    <DialogContent :class="contentClass">
      <DialogHeader>
        <DialogTitle>{{ modalTitle }}</DialogTitle>
        <DialogDescription v-if="config.description">
          {{ config.description() }}
        </DialogDescription>
      </DialogHeader>

      <ReuseFormBody :in-sheet="false" />
    </DialogContent>
  </Dialog>

  <AlertDialog v-model:open="discardConfirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t('form.unsavedTitle') }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t('form.unsavedDescription') }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t('form.keepEditing') }}</AlertDialogCancel>
        <AlertDialogAction @click="confirmDiscard">
          {{ t('form.discardChanges') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
