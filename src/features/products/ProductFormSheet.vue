<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useForm } from '@tanstack/vue-form'
import type { CategoryItem } from '@/features/categories/api'
import { Button } from '@/components/ui/button'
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import { centsToDecimalString, decimalStringToCents } from '@/lib/format'
import { productFormSchema, type ProductItem, type ProductPayload, type ProductStatus } from './api'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: ProductItem | null
  categories: readonly CategoryItem[]
  onSubmitPayload: (payload: ProductPayload, editingId?: string) => Promise<void>
}>()

const serverErrors = shallowRef<Record<string, string[]>>({})
const isEditing = computed(() => Boolean(props.editing))

const form = useForm({
  defaultValues: {
    sku: '',
    name: '',
    categoryId: '',
    priceYuan: '0.00',
    stock: 0,
    status: 'draft' as ProductStatus,
    description: '',
  },
  validators: {
    onSubmit: productFormSchema,
  },
  onSubmit: async ({ value }) => {
    serverErrors.value = {}
    try {
      await props.onSubmitPayload(
        {
          sku: value.sku.trim().toUpperCase(),
          name: value.name.trim(),
          categoryId: value.categoryId,
          priceCents: decimalStringToCents(value.priceYuan),
          stock: Number(value.stock),
          status: value.status,
          description: value.description.trim() || null,
        },
        props.editing?.id,
      )
      open.value = false
    } catch (error) {
      if (isApiError(error) && error.isValidationError && error.errors) {
        serverErrors.value = error.errors
      }
    }
  },
})

watch(
  [open, () => props.editing],
  ([isOpen, record]) => {
    if (!isOpen) return
    serverErrors.value = {}
    form.reset({
      sku: record?.sku ?? '',
      name: record?.name ?? '',
      categoryId: record?.categoryId ?? props.categories[0]?.id ?? '',
      priceYuan: record ? centsToDecimalString(record.priceCents) : '99.00',
      stock: record?.stock ?? 10,
      status: record?.status ?? 'active',
      description: record?.description ?? '',
    })
  },
  { immediate: true },
)
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="sm:max-w-lg overflow-y-auto">
      <SheetHeader>
        <SheetTitle>{{ isEditing ? '编辑产品' : '新建产品' }}</SheetTitle>
        <SheetDescription>
          金额以整数分存储于服务端，避免浮点精度丢失（api.md §2.2）。
        </SheetDescription>
      </SheetHeader>

      <form class="flex flex-1 flex-col gap-5 px-4 pb-4" @submit.prevent="form.handleSubmit">
        <FieldGroup>
          <form.Field name="sku">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.sku?.length)
                "
              >
                <FieldLabel for="prd-sku">SKU 编码</FieldLabel>
                <Input
                  id="prd-sku"
                  placeholder="KB-AL75-BLK"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.sku?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val).toUpperCase())"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.sku?.length"
                  :errors="extractFormFieldErrors('sku', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>

          <form.Field name="name">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.name?.length)
                "
              >
                <FieldLabel for="prd-name">产品名称</FieldLabel>
                <Input
                  id="prd-name"
                  placeholder="Aura 75 铝坨坨机械键盘"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.name?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.name?.length"
                  :errors="extractFormFieldErrors('name', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>

          <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <form.Field name="categoryId">
              <template #default="{ field }">
                <Field
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.categoryId?.length)
                  "
                >
                  <FieldLabel>所属分类</FieldLabel>
                  <Select
                    :model-value="field.state.value"
                    @update:model-value="(val) => field.handleChange(String(val))"
                  >
                    <SelectTrigger
                      :aria-invalid="
                        (field.state.meta.isTouched && !field.state.meta.isValid) ||
                        Boolean(serverErrors.categoryId?.length)
                      "
                    >
                      <SelectValue placeholder="选择分类" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem v-for="cat in categories" :key="cat.id" :value="cat.id">
                          {{ cat.name }}
                        </SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.categoryId?.length"
                    :errors="
                      extractFormFieldErrors('categoryId', field.state.meta.errors, serverErrors)
                    "
                  />
                </Field>
              </template>
            </form.Field>

            <form.Field name="status">
              <template #default="{ field }">
                <Field :data-invalid="Boolean(serverErrors.status?.length)">
                  <FieldLabel>上架状态</FieldLabel>
                  <Select
                    :model-value="field.state.value"
                    @update:model-value="(val) => field.handleChange(val as ProductStatus)"
                  >
                    <SelectTrigger :aria-invalid="Boolean(serverErrors.status?.length)">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="draft">草稿 (draft)</SelectItem>
                        <SelectItem value="active">在售 (active)</SelectItem>
                        <SelectItem value="archived">归档 (archived)</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldError
                    v-if="serverErrors.status?.length"
                    :errors="extractFormFieldErrors('status', [], serverErrors)"
                  />
                </Field>
              </template>
            </form.Field>
          </FieldGroup>

          <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <form.Field name="priceYuan">
              <template #default="{ field }">
                <Field
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.priceCents?.length)
                  "
                >
                  <FieldLabel for="prd-price">单价 (元)</FieldLabel>
                  <Input
                    id="prd-price"
                    placeholder="899.00"
                    :model-value="field.state.value"
                    :aria-invalid="
                      (field.state.meta.isTouched && !field.state.meta.isValid) ||
                      Boolean(serverErrors.priceCents?.length)
                    "
                    @blur="field.handleBlur"
                    @update:model-value="(val) => field.handleChange(String(val))"
                  />
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.priceCents?.length"
                    :errors="
                      extractFormFieldErrors('priceCents', field.state.meta.errors, serverErrors)
                    "
                  />
                </Field>
              </template>
            </form.Field>

            <form.Field name="stock">
              <template #default="{ field }">
                <Field
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.stock?.length)
                  "
                >
                  <FieldLabel for="prd-stock">库存数量</FieldLabel>
                  <Input
                    id="prd-stock"
                    type="number"
                    min="0"
                    :model-value="field.state.value"
                    :aria-invalid="
                      (field.state.meta.isTouched && !field.state.meta.isValid) ||
                      Boolean(serverErrors.stock?.length)
                    "
                    @blur="field.handleBlur"
                    @update:model-value="(val) => field.handleChange(Number(val) || 0)"
                  />
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.stock?.length"
                    :errors="extractFormFieldErrors('stock', field.state.meta.errors, serverErrors)"
                  />
                </Field>
              </template>
            </form.Field>
          </FieldGroup>

          <form.Field name="description">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.description?.length)
                "
              >
                <FieldLabel for="prd-desc">产品描述</FieldLabel>
                <Textarea
                  id="prd-desc"
                  rows="3"
                  placeholder="核心规格、材质与卖点说明..."
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.description?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.description?.length"
                  :errors="
                    extractFormFieldErrors('description', field.state.meta.errors, serverErrors)
                  "
                />
              </Field>
            </template>
          </form.Field>
        </FieldGroup>

        <SheetFooter class="mt-auto px-0">
          <Button type="button" variant="outline" @click="open = false">取消</Button>
          <form.Subscribe>
            <template #default="{ isSubmitting }">
              <Button type="submit" :disabled="isSubmitting">
                <Spinner v-if="isSubmitting" data-icon="inline-start" />
                {{ isEditing ? '保存修改' : '创建产品' }}
              </Button>
            </template>
          </form.Subscribe>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
