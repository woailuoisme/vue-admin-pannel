<script setup lang="ts">
import { watch } from 'vue'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { notify } from '@/components/notification'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { overviewKeys } from '@/features/overview/api'
import { usersKeys } from '@/features/users/api'
import { tryUseQueryClient } from '@/lib/query'
import { useAuthStore } from '@/stores/auth'
import { profileValidationSchema, type ProfileFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const emit = defineEmits<{
  'dirty-change': [dirty: boolean]
}>()

const authStore = useAuthStore()
const queryClient = tryUseQueryClient()

const formContext = useAppForm<ProfileFormValues>({
  defaultValues: () => ({
    name: authStore.user?.name ?? '',
    email: authStore.user?.email ?? '',
  }),
  schema: profileValidationSchema,
  operation: 'edit',
  onSubmit: async (values) => {
    const updated = await authStore.updateProfile({
      name: values.name.trim(),
      email: values.email.trim(),
    })
    formContext.reset({
      name: updated.name,
      email: updated.email,
    })
    if (queryClient) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [...usersKeys.all] }),
        queryClient.invalidateQueries({ queryKey: [...overviewKeys.all] }),
      ])
    }
    notify.success(m.profile_save_success())
  },
})

watch(
  formContext.isDirty,
  (dirty) => {
    emit('dirty-change', dirty)
  },
  { immediate: true },
)

defineExpose({
  reset: () => formContext.reset(),
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ m.profile_general_title() }}</CardTitle>
      <CardDescription>{{ m.profile_general_description() }}</CardDescription>
    </CardHeader>

    <CardContent>
      <AppForm
        :context="formContext"
        :submit-label="m.profile_save_profile()"
        hide-submit-footer
        floating-unsaved-bar
        warn-on-unsaved-changes
      >
        <FieldGroup class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField name="name" :label="m.profile_name_label()">
            <template #default="{ ariaBind, value, setValue }">
              <Input
                v-bind="ariaBind"
                autocomplete="name"
                :placeholder="m.profile_name_placeholder()"
                :model-value="String(value ?? '')"
                @update:model-value="setValue"
              />
            </template>
          </FormField>

          <FormField name="email" :label="m.profile_email_label()">
            <template #default="{ ariaBind, value, setValue }">
              <Input
                v-bind="ariaBind"
                type="email"
                autocomplete="email"
                :placeholder="m.profile_email_placeholder()"
                :model-value="String(value ?? '')"
                @update:model-value="setValue"
              />
            </template>
          </FormField>
        </FieldGroup>
      </AppForm>
    </CardContent>
  </Card>
</template>
