<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formGrid,
  numberInput,
  SchemaForm,
  selectField,
  textarea,
  textInput,
  toggle,
  type FormSchemaNode,
  type FormValues,
} from '@/components/form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import {
  categoryFormSchema,
  type CategoryFormValues,
  type CategoryItem,
  type CategoryPayload,
} from './api'

const NO_PARENT_VALUE = '__none__'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: CategoryItem | null
  parentOptions: CategoryItem[]
  onSubmitPayload: (payload: CategoryPayload, editingId?: string) => Promise<void>
}>()

const { t } = useI18n()

const availableParents = computed(() =>
  props.parentOptions.filter((c) => c.id !== props.editing?.id),
)

const defaultValues = computed<CategoryFormValues>(() => ({
  name: props.editing?.name ?? '',
  slug: props.editing?.slug ?? '',
  parentId: props.editing?.parentId ?? NO_PARENT_VALUE,
  description: props.editing?.description ?? '',
  sortOrder: props.editing?.sortOrder ?? 10,
  isActive: props.editing?.isActive ?? true,
}))

const schema = computed<FormSchemaNode<CategoryFormValues>[]>(() => [
  formGrid({
    columns: 2,
    children: [
      textInput<CategoryFormValues>({
        name: 'name',
        label: () => t('categories.form.nameLabel'),
        placeholder: () => t('categories.form.namePlaceholder'),
        required: true,
      }),
      textInput<CategoryFormValues>({
        name: 'slug',
        label: () => t('categories.form.slugLabel'),
        placeholder: () => t('categories.form.slugPlaceholder'),
        hint: () => t('categories.form.slugHint'),
        required: true,
      }),
      selectField<CategoryFormValues>({
        name: 'parentId',
        label: () => t('categories.form.parentLabel'),
        options: () => [
          { label: t('categories.form.rootOption'), value: NO_PARENT_VALUE },
          ...availableParents.value.map((cat) => ({
            label: cat.name,
            value: cat.id,
          })),
        ],
      }),
      numberInput<CategoryFormValues>({
        name: 'sortOrder',
        label: () => t('categories.form.sortLabel'),
        min: 0,
        max: 9999,
        step: 1,
      }),
      textarea<CategoryFormValues>({
        name: 'description',
        label: () => t('categories.form.descLabel'),
        placeholder: () => t('categories.form.descPlaceholder'),
        rows: 3,
        columnSpan: 'full',
      }),
      toggle<CategoryFormValues>({
        name: 'isActive',
        label: () => t('categories.form.activeLabel'),
        description: () => t('categories.form.activeHint'),
        columnSpan: 'full',
      }),
    ],
  }),
])

async function handleSubmit(values: CategoryFormValues) {
  const payload: CategoryPayload = {
    name: values.name.trim(),
    slug: values.slug.trim(),
    parentId: !values.parentId || values.parentId === NO_PARENT_VALUE ? null : values.parentId,
    description: values.description.trim() || null,
    sortOrder: Number(values.sortOrder),
    isActive: values.isActive,
  }
  await props.onSubmitPayload(payload, props.editing?.id)
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {{
            editing
              ? t('categories.form.editTitle', { name: editing.name })
              : t('categories.form.createTitle')
          }}
        </DialogTitle>
        <DialogDescription>
          {{ t('categories.form.description') }}
        </DialogDescription>
      </DialogHeader>

      <SchemaForm
        v-if="open"
        :key="editing?.id ?? 'create'"
        :schema="schema as unknown as FormSchemaNode<FormValues>[]"
        :default-values="defaultValues as unknown as FormValues"
        :validation-schema="categoryFormSchema"
        :on-submit="(vals) => handleSubmit(vals as unknown as CategoryFormValues)"
      >
        <template #footer="{ isSubmitting }">
          <DialogFooter class="pt-2">
            <Button type="button" variant="outline" :disabled="isSubmitting" @click="open = false">
              {{ t('actions.cancel') }}
            </Button>
            <Button type="submit" :disabled="isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ t('actions.save') }}
            </Button>
          </DialogFooter>
        </template>
      </SchemaForm>
    </DialogContent>
  </Dialog>
</template>
