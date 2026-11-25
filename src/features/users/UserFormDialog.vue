<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useForm } from '@tanstack/vue-form'
import type { UserRole, UserStatus } from '@/lib/api-types'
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
import { Switch } from '@/components/ui/switch'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import { userFormSchema, type UserItem, type UserPayload } from './api'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: UserItem | null
  onSubmitPayload: (payload: UserPayload, editingId?: string) => Promise<void>
}>()

const serverErrors = shallowRef<Record<string, string[]>>({})
const isEditing = computed(() => Boolean(props.editing))

const form = useForm({
  defaultValues: {
    name: '',
    email: '',
    role: 'viewer' as UserRole,
    status: 'active' as UserStatus,
    emailVerified: true,
  },
  validators: {
    onSubmit: userFormSchema,
  },
  onSubmit: async ({ value }) => {
    serverErrors.value = {}
    try {
      await props.onSubmitPayload(
        {
          name: value.name.trim(),
          email: value.email.trim(),
          role: value.role,
          status: value.status,
          emailVerified: value.emailVerified,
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
      email: record?.email ?? '',
      role: record?.role ?? 'viewer',
      status: record?.status ?? 'active',
      emailVerified: record?.emailVerified ?? true,
    })
  },
  { immediate: true },
)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ isEditing ? '编辑用户' : '新建用户' }}</DialogTitle>
        <DialogDescription> 维护控制台成员角色、账号状态与邮箱验证标记。 </DialogDescription>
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
                <FieldLabel for="usr-name">姓名</FieldLabel>
                <Input
                  id="usr-name"
                  placeholder="李明"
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

          <form.Field name="email">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverErrors.email?.length)
                "
              >
                <FieldLabel for="usr-email">邮箱</FieldLabel>
                <Input
                  id="usr-email"
                  type="email"
                  placeholder="user@example.com"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverErrors.email?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="field.state.meta.errors.length || serverErrors.email?.length"
                  :errors="extractFormFieldErrors('email', field.state.meta.errors, serverErrors)"
                />
              </Field>
            </template>
          </form.Field>

          <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <form.Field name="role">
              <template #default="{ field }">
                <Field :data-invalid="Boolean(serverErrors.role?.length)">
                  <FieldLabel>角色权限</FieldLabel>
                  <Select
                    :model-value="field.state.value"
                    @update:model-value="(val) => field.handleChange(val as UserRole)"
                  >
                    <SelectTrigger :aria-invalid="Boolean(serverErrors.role?.length)">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="admin">管理员 (admin)</SelectItem>
                        <SelectItem value="viewer">观察员 (viewer)</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldError
                    v-if="serverErrors.role?.length"
                    :errors="extractFormFieldErrors('role', [], serverErrors)"
                  />
                </Field>
              </template>
            </form.Field>

            <form.Field name="status">
              <template #default="{ field }">
                <Field :data-invalid="Boolean(serverErrors.status?.length)">
                  <FieldLabel>账号状态</FieldLabel>
                  <Select
                    :model-value="field.state.value"
                    @update:model-value="(val) => field.handleChange(val as UserStatus)"
                  >
                    <SelectTrigger :aria-invalid="Boolean(serverErrors.status?.length)">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="active">正常 (active)</SelectItem>
                        <SelectItem value="banned">封禁 (banned)</SelectItem>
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

          <form.Field name="emailVerified">
            <template #default="{ field }">
              <Field orientation="horizontal">
                <FieldLabel for="usr-verified">邮箱已验证</FieldLabel>
                <Switch
                  id="usr-verified"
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
                {{ isEditing ? '保存修改' : '创建用户' }}
              </Button>
            </template>
          </form.Subscribe>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
