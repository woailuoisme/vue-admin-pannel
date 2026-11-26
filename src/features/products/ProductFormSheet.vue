<script setup lang="ts">
import { computed } from 'vue'
import { Archive, CheckCircle2, FileEdit, Sparkles } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  combobox,
  formSection,
  numberInput,
  SchemaForm,
  textarea,
  textInput,
  toggleButtons,
  type FormSchemaNode,
  type FormValues,
} from '@/components/form'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { centsToDecimalString, decimalStringToCents } from '@/lib/format'
import { productFormSchema, type ProductItem, type ProductPayload, type ProductStatus } from './api'

interface ProductFormValues extends FormValues {
  sku: string
  name: string
  categoryId: string
  priceYuan: string
  stock: number
  status: ProductStatus
  description: string
}

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: ProductItem | null
  categories: Array<{ id: string; name: string }>
  onSubmitPayload: (payload: ProductPayload, editingId?: string) => Promise<void>
}>()

const { t } = useI18n()

const defaultValues = computed<ProductFormValues>(() => ({
  sku: props.editing?.sku ?? '',
  name: props.editing?.name ?? '',
  categoryId: props.editing?.categoryId ?? props.categories[0]?.id ?? '',
  priceYuan: props.editing ? centsToDecimalString(props.editing.priceCents) : '99.00',
  stock: props.editing?.stock ?? 20,
  status: props.editing?.status ?? 'active',
  description: props.editing?.description ?? '',
}))

const schema = computed<FormSchemaNode<ProductFormValues>[]>(() => [
  formSection({
    heading: () => t('products.form.tabBasic'),
    columns: 2,
    children: [
      textInput<ProductFormValues>({
        name: 'sku',
        label: () => t('products.form.skuLabel'),
        placeholder: () => t('products.form.skuPlaceholder'),
        uppercase: true,
        required: true,
        disabled: () => Boolean(props.editing),
        suffixAction: props.editing
          ? undefined
          : {
              icon: Sparkles,
              tooltip: () => t('products.form.generateSku'),
              onClick: ({ setValue }) => {
                const suffix = String(Math.floor(1000 + Math.random() * 9000))
                setValue(`PRD-${suffix}`)
              },
            },
      }),
      toggleButtons<ProductFormValues>({
        name: 'status',
        label: () => t('products.form.statusLabel'),
        required: true,
        options: () => [
          { label: t('products.status.active'), value: 'active', icon: CheckCircle2 },
          { label: t('products.status.draft'), value: 'draft', icon: FileEdit },
          { label: t('products.status.archived'), value: 'archived', icon: Archive },
        ],
        colors: {
          active: 'success',
          draft: 'warning',
          archived: 'neutral',
        },
      }),
      textInput<ProductFormValues>({
        name: 'name',
        label: () => t('products.form.nameLabel'),
        placeholder: () => t('products.form.namePlaceholder'),
        required: true,
        columnSpan: 'full',
      }),
      combobox<ProductFormValues>({
        name: 'categoryId',
        label: () => t('products.form.categoryLabel'),
        placeholder: () => t('products.form.categoryPlaceholder'),
        emptyText: () => t('products.form.categoryEmpty'),
        required: true,
        columnSpan: 'full',
        options: () => props.categories.map((cat) => ({ label: cat.name, value: cat.id })),
      }),
      textarea<ProductFormValues>({
        name: 'description',
        label: () => t('products.form.descLabel'),
        placeholder: () => t('products.form.descPlaceholder'),
        rows: 3,
        maxRows: 6,
        autosize: true,
        columnSpan: 'full',
      }),
    ],
  }),
  formSection({
    heading: () => t('products.form.tabPricing'),
    columns: 2,
    children: [
      textInput<ProductFormValues>({
        name: 'priceYuan',
        label: () => t('products.form.priceLabel'),
        prefix: '¥',
        hint: () => t('products.form.priceHint'),
        required: true,
      }),
      numberInput<ProductFormValues>({
        name: 'stock',
        label: () => t('products.form.stockLabel'),
        min: 0,
        step: 1,
        required: true,
      }),
    ],
  }),
])

async function handleSubmit(values: ProductFormValues) {
  await props.onSubmitPayload(
    {
      sku: values.sku.trim().toUpperCase(),
      name: values.name.trim(),
      categoryId: values.categoryId,
      priceCents: decimalStringToCents(values.priceYuan),
      stock: Number(values.stock),
      status: values.status,
      description: values.description.trim() || null,
    },
    props.editing?.id,
  )
  open.value = false
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="sm:max-w-lg overflow-y-auto">
      <SheetHeader>
        <SheetTitle>
          {{
            editing
              ? t('products.form.editTitle', { sku: editing.sku })
              : t('products.form.createTitle')
          }}
        </SheetTitle>
        <SheetDescription>
          {{ t('products.form.description') }}
        </SheetDescription>
      </SheetHeader>

      <div class="flex-1 px-4 pb-4">
        <SchemaForm
          v-if="open"
          :key="editing?.id ?? 'create'"
          :schema="schema as unknown as FormSchemaNode<FormValues>[]"
          :default-values="defaultValues as unknown as FormValues"
          :validation-schema="productFormSchema"
          :on-submit="(vals) => handleSubmit(vals as unknown as ProductFormValues)"
        >
          <template #footer="{ isSubmitting }">
            <SheetFooter class="px-0 pt-2">
              <Button
                type="button"
                variant="outline"
                :disabled="isSubmitting"
                @click="open = false"
              >
                {{ t('actions.cancel') }}
              </Button>
              <Button type="submit" :disabled="isSubmitting">
                <Spinner v-if="isSubmitting" data-icon="inline-start" />
                {{ editing ? t('products.form.updateSubmit') : t('products.form.createSubmit') }}
              </Button>
            </SheetFooter>
          </template>
        </SchemaForm>
      </div>
    </SheetContent>
  </Sheet>
</template>
