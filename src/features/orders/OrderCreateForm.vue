<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import {
  AppForm,
  ComboboxControl,
  FormField,
  FormRepeater,
  NumberControl,
  TextareaAutosize,
  useAppForm,
  type FormOperation,
  type SelectOption,
} from '@/components/form'
import { Field, FieldContent, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { ProductItem } from '@/features/products/api'
import type { UserItem } from '@/features/users/api'
import { formatCurrencyCents } from '@/lib/format'
import { computeEstimatedTotalCents, createOrderSchema, type OrderCreateFormValues } from './schemas'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const OrderLocationField = defineAsyncComponent(() => import('./OrderLocationField.vue'))

const {
  defaultValues,
  operation = 'create',
  users,
  products,
  onSubmit,
} = defineProps<{
  defaultValues: OrderCreateFormValues
  operation?: FormOperation
  users: readonly UserItem[]
  products: readonly ProductItem[]
  onSubmit: (values: OrderCreateFormValues) => Promise<void> | void
}>()

const userOptions = computed<readonly SelectOption[]>(() =>
  users.map((u) => ({
    label: `${u.name} (${u.email})`,
    value: u.id,
  })),
)

const productOptions = computed<readonly SelectOption[]>(() =>
  products.map((p) => ({
    label: `${p.name} · ${formatCurrencyCents(p.priceCents, currentLocale.value)}`,
    value: p.id,
  })),
)

const form = useAppForm<OrderCreateFormValues>({
  defaultValues: () => defaultValues,
  schema: createOrderSchema,
  operation: () => operation,
  onSubmit,
})

const estimatedTotalDisplay = computed(() =>
  formatCurrencyCents(computeEstimatedTotalCents(form.values.value.items, products), currentLocale.value),
)

function resolveLineItemLabel(idx: number, line: { productId?: string }): string {
  const found = products.find((p) => p.id === line.productId)
  return found ? `#${idx + 1} · ${found.name}` : `#${idx + 1}`
}

function createDefaultLineItem() {
  return {
    productId: products[0]?.id ?? '',
    quantity: 1,
  }
}
</script>

<template>
  <AppForm :context="form" hide-submit-footer>
    <FormField name="userId" :label="m.orders_form_customer_label()">
      <template #default="{ controlBind }">
        <ComboboxControl
          v-bind="controlBind"
          :options="userOptions"
          :placeholder="m.orders_form_customer_placeholder()"
          :empty-text="m.orders_form_customer_empty()"
        />
      </template>
    </FormField>

    <FormRepeater
      name="items"
      :label="m.orders_form_items_label()"
      :add-label="m.orders_form_add_item_label()"
      :min-items="1"
      :max-items="10"
      :columns="3"
      reorderable
      cloneable
      :item-label="resolveLineItemLabel"
      :default-item="createDefaultLineItem"
    >
      <template #item="{ fieldName }">
        <FormField :name="fieldName('productId')" :label="m.orders_form_product_label()" :span="2">
          <template #default="{ controlBind }">
            <ComboboxControl
              v-bind="controlBind"
              :options="productOptions"
              :placeholder="m.orders_form_product_placeholder()"
              :empty-text="m.orders_form_product_empty()"
            />
          </template>
        </FormField>

        <FormField :name="fieldName('quantity')" :label="m.orders_form_quantity_label()">
          <template #default="{ controlBind }">
            <NumberControl v-bind="controlBind" :min="1" :max="999" :step="1" />
          </template>
        </FormField>
      </template>
    </FormRepeater>

    <Field>
      <FieldLabel>{{ m.orders_form_total_label() }}</FieldLabel>
      <FieldContent>
        <span class="text-base font-semibold tabular-nums">{{ estimatedTotalDisplay }}</span>
      </FieldContent>
    </Field>

    <FormField name="shippingAddress" :label="m.orders_form_address_label()">
      <template #default="{ ariaBind, value, setValue }">
        <Input
          v-bind="ariaBind"
          :placeholder="m.orders_form_address_placeholder()"
          :model-value="String(value ?? '')"
          @update:model-value="setValue"
        />
      </template>
    </FormField>

    <Field>
      <FieldLabel>{{ m.orders_form_pick_location_label() }}</FieldLabel>
      <FieldContent>
        <OrderLocationField @select-address="(addr: string) => form.setFieldValue('shippingAddress', addr)" />
      </FieldContent>
    </Field>

    <FormField name="notes" :label="m.orders_form_notes_label()">
      <template #default="{ controlBind }">
        <TextareaAutosize
          v-bind="controlBind"
          :placeholder="m.orders_form_notes_placeholder()"
          :rows="2"
          :max-rows="5"
          autosize
        />
      </template>
    </FormField>
  </AppForm>
</template>
