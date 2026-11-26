<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SchemaForm, useFormSchema } from '@/components/form'
import { notify } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { useAuthStore } from '@/stores/auth'
import {
  createPasswordFormNodes,
  passwordValidationSchema,
  type PasswordFormValues,
} from './schemas'

const { t } = useI18n()
const authStore = useAuthStore()

const schema = computed(() => createPasswordFormNodes(t))

const emptyValues: PasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

const formContext = useFormSchema<PasswordFormValues>({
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
      .title(t('profile.passwordUpdatedTitle'))
      .body(t('profile.passwordUpdatedBody'))
      .success()
      .send({ inbox: true })
  },
})

const isSubmitting = computed(() => formContext.isSubmitting.value)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ t('profile.securityTitle') }}</CardTitle>
      <CardDescription>{{ t('profile.securityDescription') }}</CardDescription>
    </CardHeader>

    <CardContent>
      <SchemaForm :schema="schema" :context="formContext" operation="edit">
        <template #footer>
          <div class="flex items-center justify-end gap-2">
            <Button type="submit" :disabled="isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ t('profile.updatePassword') }}
            </Button>
          </div>
        </template>
      </SchemaForm>
    </CardContent>
  </Card>
</template>
