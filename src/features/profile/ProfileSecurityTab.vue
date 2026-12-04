<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ComponentExposed } from 'vue-component-type-helpers'
import { SchemaForm } from '@/components/form'
import { notify } from '@/components/notification'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthStore } from '@/stores/auth'
import { createPasswordFormNodes, passwordValidationSchema, type PasswordFormValues } from './schemas'

const emit = defineEmits<{
  'dirty-change': [dirty: boolean]
}>()

const { t } = useI18n()
const authStore = useAuthStore()
const formRef = useTemplateRef<ComponentExposed<typeof SchemaForm>>('schemaFormRef')

const schema = createPasswordFormNodes(t)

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
    .title(t('profile.passwordUpdatedTitle'))
    .body(t('profile.passwordUpdatedBody'))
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
      <CardTitle>{{ t('profile.securityTitle') }}</CardTitle>
      <CardDescription>{{ t('profile.securityDescription') }}</CardDescription>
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
        :submit-label="t('profile.updatePassword')"
        :on-submit="handleUpdatePassword"
      />
    </CardContent>
  </Card>
</template>
