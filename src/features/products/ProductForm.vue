<script setup lang="ts">
import { computed } from 'vue'
import { Sparkles } from '@lucide/vue'
import { SectionCard } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import {
  AppForm,
  ComboboxControl,
  FormField,
  NumberControl,
  TextControl,
  TextareaAutosize,
  ToggleButtonsControl,
  useAppForm,
  type FormOperation,
  type SelectOption,
} from '@/components/form'
import { Input } from '@/components/ui/input'
import { InputGroupButton } from '@/components/ui/input-group'
import type { CategoryItem } from '@/features/categories/api'
import { productFormSchema, type ProductFormValues } from './schemas'
import { PRODUCT_STATUS_CATALOG } from './status'
import { m } from '@/paraglide/messages'

const {
  defaultValues,
  operation = 'create',
  isEditing = false,
  categories,
  onSubmit,
} = defineProps<{
  defaultValues: ProductFormValues
  operation?: FormOperation
  isEditing?: boolean
  categories: readonly CategoryItem[]
  onSubmit: (values: ProductFormValues) => Promise<void> | void
}>()

const categoryOptions = computed<readonly SelectOption[]>(() =>
  categories.map((cat) => ({ label: cat.name, value: cat.id })),
)
const statusOptions = computed(() => PRODUCT_STATUS_CATALOG.toOptions())
const statusColors = PRODUCT_STATUS_CATALOG.toColors()

const form = useAppForm<ProductFormValues>({
  defaultValues: () => defaultValues,
  schema: productFormSchema,
  operation: () => operation,
  onSubmit,
})

function generateSku() {
  const suffix = String(Math.floor(1000 + Math.random() * 9000))
  form.setFieldValue('sku', `PRD-${suffix}`)
}
</script>

<template>
  <AppForm :context="form" hide-submit-footer>
    <SectionCard :title="m.products_form_tab_basic()" :columns="2">
      <FormField name="sku" :label="m.products_form_sku_label()" :disabled="isEditing">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" mask="sku" :placeholder="m.products_form_sku_placeholder()">
            <template v-if="!isEditing" #suffix-action>
              <SafeTooltip :content="m.products_form_generate_sku()">
                <InputGroupButton size="icon-xs" :aria-label="m.products_form_generate_sku()" @click="generateSku">
                  <Sparkles />
                </InputGroupButton>
              </SafeTooltip>
            </template>
          </TextControl>
        </template>
      </FormField>

      <FormField name="status" :label="m.products_form_status_label()" omit-label-for>
        <template #default="{ controlBind, labelId }">
          <ToggleButtonsControl
            v-bind="controlBind"
            :label-id="labelId"
            :options="statusOptions"
            :colors="statusColors"
          />
        </template>
      </FormField>

      <FormField name="name" :label="m.products_form_name_label()" span="full">
        <template #default="{ ariaBind, value, setValue }">
          <Input
            v-bind="ariaBind"
            :placeholder="m.products_form_name_placeholder()"
            :model-value="String(value ?? '')"
            @update:model-value="setValue"
          />
        </template>
      </FormField>

      <FormField name="categoryId" :label="m.products_form_category_label()" span="full">
        <template #default="{ controlBind }">
          <ComboboxControl
            v-bind="controlBind"
            :options="categoryOptions"
            :placeholder="m.products_form_category_placeholder()"
            :empty-text="m.products_form_category_empty()"
          />
        </template>
      </FormField>

      <FormField name="description" :label="m.products_form_desc_label()" span="full">
        <template #default="{ controlBind }">
          <TextareaAutosize
            v-bind="controlBind"
            :placeholder="m.products_form_desc_placeholder()"
            :rows="3"
            :max-rows="6"
            autosize
          />
        </template>
      </FormField>
    </SectionCard>

    <SectionCard :title="m.products_form_tab_pricing()" :columns="2">
      <FormField name="priceYuan" :label="m.products_form_price_label()" :hint="m.products_form_price_hint()">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" prefix="¥" mask="decimal" />
        </template>
      </FormField>

      <FormField name="stock" :label="m.products_form_stock_label()">
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" :min="0" :step="1" />
        </template>
      </FormField>
    </SectionCard>
  </AppForm>
</template>
