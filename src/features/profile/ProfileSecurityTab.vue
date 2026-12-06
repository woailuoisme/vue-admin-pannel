<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'
import { SchemaForm } from '@/components/form'
import { notify } from '@/components/notification'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthStore } from '@/stores/auth'
import { createPasswordFormNodes, passwordValidationSchema, type PasswordFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const emit = defineEmits<{
  'dirty-change': [dirty: boolean]
}>()

const authStore = useAuthStore()
const formRef = useTemplateRef<ComponentExposed<typeof SchemaForm>>('schemaFormRef')

const schema = createPasswordFormNodes()

const emptyValues: PasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

async function handleUpdatePassword(values: PasswordFormValues) {
  await authStore.changePassword({
    currentPassword: values.currentPassword,
    newPassword: values.newPassword,
  })
  formRef.value?.reset(emptyValues)
  notify()
    .title(m.profile_password_updated_title())
    .body(m.profile_password_updated_body())
    .success()
    .send({ inbox: true })
}

const isDirty = computed(() => Boolean(formRef.value?.isDirty))

watch(
  isDirty,
  (dirty) => {
    emit('dirty-change', dirty)
  },
  { immediate: true },
)

defineExpose({
  reset: () => formRef.value?.reset(),
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ m.profile_security_title() }}</CardTitle>
      <CardDescription>{{ m.profile_security_description() }}</CardDescription>
    </CardHeader>

    <CardContent>
      <SchemaForm
        ref="schemaFormRef"
        :schema="schema"
        :default-values="emptyValues"
        :validation-schema="passwordValidationSchema"
        operation="edit"
        hide-submit-footer
        floating-unsaved-bar
        warn-on-unsaved-changes
        :submit-label="m.profile_update_password()"
        :on-submit="handleUpdatePassword"
      />
    </CardContent>
  </Card>
</template>
