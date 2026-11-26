<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { MapPin } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { MapLocationPicker, type MapPickedLocation } from '@/components/map'
import {
  combobox,
  customField,
  formGrid,
  numberInput,
  repeater,
  SchemaForm,
  textarea,
  textInput,
  useFormSchema,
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
import type { ProductItem } from '@/features/products/api'
import type { UserItem } from '@/features/users/api'
import { formatCurrencyCents } from '@/lib/format'
import { createOrderSchema, type CreateOrderPayload } from './api'
import { getLocationPresets } from './logistics-geo'

interface OrderLineFormValue {
  productId: string
  quantity: number
}

interface OrderCreateFormValues extends FormValues {
  userId: string
  items: OrderLineFormValue[]
  shippingAddress: string
  notes: string
}

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  users: UserItem[]
  products: ProductItem[]
  onSubmitPayload: (payload: CreateOrderPayload) => Promise<void>
}>()

const { t, locale } = useI18n()
const pickerOpen = ref(false)
const pickedLocation = ref<MapPickedLocation | null>(null)
const locationPresets = getLocationPresets()

const activeProducts = computed(() => props.products.filter((p) => p.status !== 'archived'))
const productPriceMap = computed(
  () => new Map(activeProducts.value.map((p) => [p.id, p.priceCents] as const)),
)

function buildInitialValues(): OrderCreateFormValues {
  return {
    userId: props.users[0]?.id ?? '',
    items: [
      {
        productId: activeProducts.value[0]?.id ?? '',
        quantity: 1,
      },
    ],
    shippingAddress: '',
    notes: '',
  }
}

const formContext = useFormSchema<OrderCreateFormValues>({
  defaultValues: buildInitialValues(),
  schema: createOrderSchema,
  onSubmit: async (values) => {
    await props.onSubmitPayload({
      userId: values.userId,
      items: values.items.map((line) => ({
        productId: line.productId,
        quantity: Number(line.quantity),
      })),
      shippingAddress: values.shippingAddress.trim(),
      notes: values.notes.trim() || null,
    })
    open.value = false
  },
})

watch(open, (isOpen) => {
  if (isOpen) {
    pickerOpen.value = false
    pickedLocation.value = null
    formContext.reset(buildInitialValues())
  }
})

function handleLocationPick(loc: MapPickedLocation | null) {
  pickedLocation.value = loc
  if (loc?.address) {
    formContext.setFieldValue('shippingAddress', loc.address)
  }
}

const estimatedTotalCents = computed(() => {
  const lines = formContext.values.value.items
  if (!Array.isArray(lines)) return 0
  return lines.reduce((sum, item) => {
    const unit = productPriceMap.value.get(item.productId) ?? 0
    return sum + unit * Math.max(0, Number(item.quantity) || 0)
  }, 0)
})

const schema = computed<FormSchemaNode<OrderCreateFormValues>[]>(() => [
  formGrid({
    columns: 1,
    children: [
      combobox<OrderCreateFormValues>({
        name: 'userId',
        label: () => t('orders.form.customerLabel'),
        placeholder: () => t('orders.form.customerPlaceholder'),
        emptyText: () => t('orders.form.customerEmpty'),
        required: true,
        options: () =>
          props.users.map((u) => ({
            label: `${u.name} (${u.email})`,
            value: u.id,
          })),
      }),
      repeater<OrderCreateFormValues>({
        name: 'items',
        label: () => t('orders.form.itemsLabel'),
        addLabel: () => t('orders.form.addItemLabel'),
        minItems: 1,
        maxItems: 10,
        columns: 3,
        reorderable: true,
        cloneable: true,
        itemLabel: (idx, line) => {
          const found = activeProducts.value.find((p) => p.id === line.productId)
          return found ? `#${idx + 1} · ${found.name}` : `#${idx + 1}`
        },
        defaultItem: () => ({
          productId: activeProducts.value[0]?.id ?? '',
          quantity: 1,
        }),
        fields: [
          combobox({
            name: 'productId',
            label: () => t('orders.form.productLabel'),
            placeholder: () => t('orders.form.productPlaceholder'),
            emptyText: () => t('orders.form.productEmpty'),
            columnSpan: 2,
            options: () =>
              activeProducts.value.map((p) => ({
                label: `${p.name} · ${formatCurrencyCents(p.priceCents, locale.value)}`,
                value: p.id,
              })),
          }),
          numberInput({
            name: 'quantity',
            label: () => t('orders.form.quantityLabel'),
            min: 1,
            max: 999,
            step: 1,
          }),
        ],
      }),
      customField<OrderCreateFormValues>({
        name: '_summary',
        label: () => t('orders.form.totalLabel'),
        render: () => formatCurrencyCents(estimatedTotalCents.value, locale.value),
      }),
      textInput<OrderCreateFormValues>({
        name: 'shippingAddress',
        label: () => t('orders.form.addressLabel'),
        placeholder: () => t('orders.form.addressPlaceholder'),
        required: true,
      }),
      customField<OrderCreateFormValues>({
        name: '_locationPicker',
        label: () => t('orders.form.pickLocationLabel'),
        render: () =>
          h('div', { class: 'flex flex-col gap-2' }, [
            h(
              Button,
              {
                type: 'button',
                variant: 'outline',
                size: 'sm',
                class: 'self-start',
                onClick: () => {
                  pickerOpen.value = !pickerOpen.value
                },
              },
              () => [
                h(MapPin, { 'data-icon': 'inline-start' }),
                pickerOpen.value
                  ? t('orders.form.pickLocationToggleHide')
                  : t('orders.form.pickLocationToggleShow'),
              ],
            ),
            pickerOpen.value
              ? h(MapLocationPicker, {
                  modelValue: pickedLocation.value,
                  presets: locationPresets,
                  heightClass: 'h-[220px]',
                  'onUpdate:modelValue': handleLocationPick,
                })
              : null,
          ]),
      }),
      textarea<OrderCreateFormValues>({
        name: 'notes',
        label: () => t('orders.form.notesLabel'),
        placeholder: () => t('orders.form.notesPlaceholder'),
        rows: 2,
        maxRows: 5,
        autosize: true,
      }),
    ],
  }),
])
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{{ t('orders.form.createTitle') }}</DialogTitle>
        <DialogDescription>
          {{ t('orders.form.description') }}
        </DialogDescription>
      </DialogHeader>

      <SchemaForm
        :schema="schema as unknown as FormSchemaNode<FormValues>[]"
        :context="formContext as unknown as never"
      >
        <template #footer="{ isSubmitting }">
          <DialogFooter class="pt-2">
            <Button type="button" variant="outline" :disabled="isSubmitting" @click="open = false">
              {{ t('actions.cancel') }}
            </Button>
            <Button type="submit" :disabled="isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ t('orders.form.submitLabel') }}
            </Button>
          </DialogFooter>
        </template>
      </SchemaForm>
    </DialogContent>
  </Dialog>
</template>
