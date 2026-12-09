<script setup lang="ts">
import { watch } from 'vue'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { notify } from '@/components/notification'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/stores/auth'
import { passwordValidationSchema, type PasswordFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const emit = defineEmits<{
  'dirty-change': [dirty: boolean]
}>()

const authStore = useAuthStore()

const emptyValues: PasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

const formContext = useAppForm<PasswordFormValues>({
  defaultValues: emptyValues,
  schema: passwordValidationSchema,
  operation: 'edit',
  onSubmit: async (values) => {
    await authStore.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    })
    formContext.reset(emptyValues)
    notify()
      .title(m.profile_password_updated_title())
      .body(m.profile_password_updated_body())
      .success()
      .send({ inbox: true })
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
      <CardTitle>{{ m.profile_security_title() }}</CardTitle>
      <CardDescription>{{ m.profile_security_description() }}</CardDescription>
    </CardHeader>

    <CardContent>
      <AppForm
        :context="formContext"
        :submit-label="m.profile_update_password()"
        hide-submit-footer
        floating-unsaved-bar
        warn-on-unsaved-changes
      >
        <FieldGroup class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField name="currentPassword" :label="m.profile_current_password_label()" span="full">
            <template #default="{ ariaBind, value, setValue }">
              <Input
                v-bind="ariaBind"
                type="password"
                autocomplete="current-password"
                :placeholder="m.profile_current_password_placeholder()"
                :model-value="String(value ?? '')"
                @update:model-value="setValue"
              />
            </template>
          </FormField>

          <FormField name="newPassword" :label="m.profile_new_password_label()">
            <template #default="{ ariaBind, value, setValue }">
              <Input
                v-bind="ariaBind"
                type="password"
                autocomplete="new-password"
                :placeholder="m.profile_new_password_placeholder()"
                :model-value="String(value ?? '')"
                @update:model-value="setValue"
              />
            </template>
          </FormField>

          <FormField name="confirmPassword" :label="m.profile_confirm_password_label()">
            <template #default="{ ariaBind, value, setValue }">
              <Input
                v-bind="ariaBind"
                type="password"
                autocomplete="new-password"
                :placeholder="m.profile_confirm_password_placeholder()"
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
