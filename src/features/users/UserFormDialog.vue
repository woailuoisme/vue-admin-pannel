<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formGrid,
  SchemaForm,
  selectField,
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
import { userFormSchema, type UserItem, type UserPayload } from './api'

interface UserFormValues extends FormValues {
  name: string
  email: string
  role: UserPayload['role']
  status: UserPayload['status']
  emailVerified: boolean
}

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  editing: UserItem | null
  onSubmitPayload: (payload: UserPayload, editingId?: string) => Promise<void>
}>()

const { t } = useI18n()

const defaultValues = computed<UserFormValues>(() => ({
  name: props.editing?.name ?? '',
  email: props.editing?.email ?? '',
  role: props.editing?.role ?? 'viewer',
  status: props.editing?.status ?? 'active',
  emailVerified: props.editing?.emailVerified ?? true,
}))

const schema = computed<FormSchemaNode<UserFormValues>[]>(() => [
  formGrid({
    columns: 2,
    children: [
      textInput<UserFormValues>({
        name: 'name',
        label: () => t('users.form.nameLabel'),
        placeholder: () => t('users.form.namePlaceholder'),
        required: true,
      }),
      textInput<UserFormValues>({
        name: 'email',
        type: 'email',
        label: () => t('users.form.emailLabel'),
        placeholder: () => t('users.form.emailPlaceholder'),
        required: true,
      }),
      selectField<UserFormValues>({
        name: 'role',
        label: () => t('users.form.roleLabel'),
        options: () => [
          { label: t('users.role.admin'), value: 'admin' },
          { label: t('users.role.viewer'), value: 'viewer' },
        ],
      }),
      selectField<UserFormValues>({
        name: 'status',
        label: () => t('users.form.statusLabel'),
        options: () => [
          { label: t('users.status.active'), value: 'active' },
          { label: t('users.status.banned'), value: 'banned' },
        ],
      }),
      toggle<UserFormValues>({
        name: 'emailVerified',
        label: () => t('users.form.emailVerifiedLabel'),
        description: () => t('users.form.emailVerifiedHint'),
        columnSpan: 'full',
      }),
    ],
  }),
])

async function handleSubmit(values: UserFormValues) {
  await props.onSubmitPayload(
    {
      name: values.name.trim(),
      email: values.email.trim(),
      role: values.role,
      status: values.status,
      emailVerified: values.emailVerified,
    },
    props.editing?.id,
  )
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
              ? t('users.form.editTitle', { name: editing.name })
              : t('users.form.createTitle')
          }}
        </DialogTitle>
        <DialogDescription>
          {{ t('users.form.description') }}
        </DialogDescription>
      </DialogHeader>

      <SchemaForm
        v-if="open"
        :key="editing?.id ?? 'create'"
        :schema="schema as unknown as FormSchemaNode<FormValues>[]"
        :default-values="defaultValues as unknown as FormValues"
        :validation-schema="userFormSchema"
        :on-submit="(vals) => handleSubmit(vals as unknown as UserFormValues)"
      >
        <template #footer="{ isSubmitting }">
          <DialogFooter class="pt-2">
            <Button type="button" variant="outline" :disabled="isSubmitting" @click="open = false">
              {{ t('actions.cancel') }}
            </Button>
            <Button type="submit" :disabled="isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ editing ? t('users.form.updateSubmit') : t('users.form.createSubmit') }}
            </Button>
          </DialogFooter>
        </template>
      </SchemaForm>
    </DialogContent>
  </Dialog>
</template>
