<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useForm } from '@tanstack/vue-form'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import { categoryFormSchema, type CategoryItem, type CategoryPayload } from './api'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: CategoryItem | null
  parentOptions: readonly CategoryItem[]
  onSubmitPayload: (payload: CategoryPayload, editingId?: string) => Promise<void>
}>()

const serverErrors = shallowRef<Record<string, string[]>>({})
const isEditing = computed(() => Boolean(props.editing))

const availableParents = computed(() =>
  props.parentOptions.filter((c) => c.id !== props.editing?.id),
)

const form = useForm({
  defaultValues: {
    name: '',
    slug: '',
    parentId: null as string | null,
    description: '',
    sortOrder: 0,
    isActive: true,
  },
  validators: {
    onSubmit: categoryFormSchema,
  },
  onSubmit: async ({ value }) => {
    serverErrors.value = {}
    try {
      await props.onSubmitPayload(
        {
          name: value.name.trim(),
          slug: value.slug.trim(),
          parentId: value.parentId || null,
          description: value.description.trim() || null,
          sortOrder: Number(value.sortOrder),
          isActive: value.isActive,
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
      name: record?.name ?? '',
      slug: record?.slug ?? '',
      parentId: record?.parentId ?? null,
      description: record?.description ?? '',
      sortOrder: record?.sortOrder ?? 0,
      isActive: record?.isActive ?? true,
    })
  },
  { immediate: true },
)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ isEditing ? '编辑产品分类' : '新建产品分类' }}</DialogTitle>
        <DialogDescription> 维护商品类目层级、URL Slug 与前台展示顺序。 </DialogDescription>
      </DialogHeader>

      <form class="flex flex-col gap-5" @submit.prevent="form.handleSubmit">
        <FieldGroup>
          <form.Field name="name">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.name?.length)
                "
              >
                <FieldLabel for="cat-name">分类名称</FieldLabel>
                <Input
                  id="cat-name"
                  placeholder="例如：机械键盘"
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

          <form.Field name="slug">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.slug?.length)
                "
              >
                <FieldLabel for="cat-slug">Slug 标识</FieldLabel>
                <Input
                  id="cat-slug"
                  placeholder="mechanical-keyboards"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.slug?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.slug?.length"
                  :errors="extractFormFieldErrors('slug', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>

          <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <form.Field name="parentId">
              <template #default="{ field }">
                <Field :data-invalid="Boolean(serverErrors.parentId?.length)">
                  <FieldLabel>父级分类</FieldLabel>
                  <Select
                    :model-value="field.state.value ?? '__root__'"
                    @update:model-value="
                      (val) => field.handleChange(val === '__root__' ? null : String(val))
                    "
                  >
                    <SelectTrigger :aria-invalid="Boolean(serverErrors.parentId?.length)">
                      <SelectValue placeholder="顶级分类" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="__root__">无（顶级分类）</SelectItem>
                        <SelectItem v-for="cat in availableParents" :key="cat.id" :value="cat.id">
                          {{ cat.name }}
                        </SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldError
                    v-if="serverErrors.parentId?.length"
                    :errors="extractFormFieldErrors('parentId', [], serverErrors)"
                  />
                </Field>
              </template>
            </form.Field>

            <form.Field name="sortOrder">
              <template #default="{ field }">
                <Field
                  :data-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.sortOrder?.length)
                  "
                >
                  <FieldLabel for="cat-sort">排序权重</FieldLabel>
                  <Input
                    id="cat-sort"
                    type="number"
                    min="0"
                    :model-value="field.state.value"
                    :aria-invalid="
                      (field.state.meta.isTouched && !field.state.meta.isValid) ||
                      Boolean(serverErrors.sortOrder?.length)
                    "
                    @blur="field.handleBlur"
                    @update:model-value="(val) => field.handleChange(Number(val) || 0)"
                  />
                  <FieldError
                    v-if="field.state.meta.errors.length || serverErrors.sortOrder?.length"
                    :errors="
                      extractFormFieldErrors('sortOrder', field.state.meta.errors, serverErrors)
                    "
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
                <FieldLabel for="cat-desc">描述</FieldLabel>
                <Textarea
                  id="cat-desc"
                  rows="2"
                  placeholder="可选，填写分类用途说明"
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

          <form.Field name="isActive">
            <template #default="{ field }">
              <Field orientation="horizontal">
                <FieldLabel for="cat-active">启用该分类</FieldLabel>
                <Switch
                  id="cat-active"
                  :model-value="field.state.value"
                  @update:model-value="(val) => field.handleChange(Boolean(val))"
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
                {{ isEditing ? '保存修改' : '创建分类' }}
              </Button>
            </template>
          </form.Subscribe>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
