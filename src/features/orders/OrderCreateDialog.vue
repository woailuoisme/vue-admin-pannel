<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { useForm } from '@tanstack/vue-form'
import type { ProductItem } from '@/features/products/api'
import type { UserItem } from '@/features/users/api'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import { formatCurrencyCents } from '@/lib/format'
import { createOrderSchema, type CreateOrderPayload } from './api'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  users: readonly UserItem[]
  products: readonly ProductItem[]
  onSubmitPayload: (payload: CreateOrderPayload) => Promise<void>
}>()

const serverErrors = shallowRef<Record<string, string[]>>({})

const form = useForm({
  defaultValues: {
    userId: '',
    productId: '',
    quantity: 1,
    shippingAddress: '',
    notes: '',
  },
  validators: {
    onSubmit: createOrderSchema,
  },
  onSubmit: async ({ value }) => {
    serverErrors.value = {}
    try {
      await props.onSubmitPayload({
        userId: value.userId,
        shippingAddress: value.shippingAddress.trim(),
        notes: value.notes.trim() || null,
        items: [{ productId: value.productId, quantity: Number(value.quantity) }],
      })
      open.value = false
    } catch (error) {
      if (isApiError(error) && error.isValidationError && error.errors) {
        serverErrors.value = error.errors
      }
    }
  },
})

watch(open, (isOpen) => {
  if (!isOpen) return
  serverErrors.value = {}
  form.reset({
    userId: props.users[0]?.id ?? '',
    productId: props.products[0]?.id ?? '',
    quantity: 1,
    shippingAddress: '',
    notes: '',
  })
})

watch([() => props.users, () => props.products], ([users, products]) => {
  if (!open.value) return
  if (!form.state.values.userId && users[0]?.id) {
    form.setFieldValue('userId', users[0].id)
  }
  if (!form.state.values.productId && products[0]?.id) {
    form.setFieldValue('productId', products[0].id)
  }
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>创建测试订单</DialogTitle>
        <DialogDescription>
          提交时自动携带 Idempotency-Key 防重放，后端将自动计算金额并生成雪花 ID。
        </DialogDescription>
      </DialogHeader>

      <form class="flex flex-col gap-5" @submit.prevent="form.handleSubmit">
        <FieldGroup>
          <form.Field name="userId">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.userId?.length)
                "
              >
                <FieldLabel>下单客户</FieldLabel>
                <Select
                  :model-value="field.state.value"
                  @update:model-value="(val) => field.handleChange(String(val))"
                >
                  <SelectTrigger
                    :aria-invalid="
                      (field.state.meta.isTouched && !field.state.meta.isValid) ||
                      Boolean(serverErrors.userId?.length)
                    "
                  >
                    <SelectValue placeholder="选择客户" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="u in users" :key="u.id" :value="u.id">
                        {{ u.name }} ({{ u.email }})
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.userId?.length"
                  :errors="extractFormFieldErrors('userId', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>

          <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <form.Field name="productId">
              <template #default="{ field }">
                <Field
                  class="sm:col-span-2"
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.productId?.length)
                  "
                >
                  <FieldLabel>选购商品</FieldLabel>
                  <Select
                    :model-value="field.state.value"
                    @update:model-value="(val) => field.handleChange(String(val))"
                  >
                    <SelectTrigger
                      :aria-invalid="
                        (field.state.meta.isTouched && !field.state.meta.isValid) ||
                        Boolean(serverErrors.productId?.length)
                      "
                    >
                      <SelectValue placeholder="选择商品" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem v-for="p in products" :key="p.id" :value="p.id">
                          {{ p.name }} ({{ formatCurrencyCents(p.priceCents) }})
                        </SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.productId?.length"
                    :errors="
                      extractFormFieldErrors('productId', field.state.meta.errors, serverErrors)
                    "
                  />
                </Field>
              </template>
            </form.Field>

            <form.Field name="quantity">
              <template #default="{ field }">
                <Field
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.quantity?.length)
                  "
                >
                  <FieldLabel for="ord-qty">数量</FieldLabel>
                  <Input
                    id="ord-qty"
                    type="number"
                    min="1"
                    :model-value="field.state.value"
                    :aria-invalid="
                      (field.state.meta.isTouched && !field.state.meta.isValid) ||
                      Boolean(serverErrors.quantity?.length)
                    "
                    @blur="field.handleBlur"
                    @update:model-value="(val) => field.handleChange(Number(val) || 1)"
                  />
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.quantity?.length"
                    :errors="
                      extractFormFieldErrors('quantity', field.state.meta.errors, serverErrors)
                    "
                  />
                </Field>
              </template>
            </form.Field>
          </FieldGroup>

          <form.Field name="shippingAddress">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.shippingAddress?.length)
                "
              >
                <FieldLabel for="ord-addr">收货地址</FieldLabel>
                <Input
                  id="ord-addr"
                  placeholder="上海市浦东新区张江科学城 88 号"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.shippingAddress?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.shippingAddress?.length"
                  :errors="
                    extractFormFieldErrors('shippingAddress', field.state.meta.errors, serverErrors)
                  "
                />
              </Field>
            </template>
          </form.Field>

          <form.Field name="notes">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.notes?.length)
                "
              >
                <FieldLabel for="ord-notes">订单备注</FieldLabel>
                <Textarea
                  id="ord-notes"
                  rows="2"
                  placeholder="可选，如开票需求或配送时段"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.notes?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.notes?.length"
                  :errors="extractFormFieldErrors('notes', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>
        </FieldGroup>

        <DialogFooter>
          <Button type="button" variant="outline" @click="open = false">取消</Button>
          <form.Subscribe>
            <template #default="{ isSubmitting }">
              <Button type="submit" :disabled="isSubmitting">
                <Spinner v-if="isSubmitting" data-icon="inline-start" />
                提交订单
              </Button>
            </template>
          </form.Subscribe>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
