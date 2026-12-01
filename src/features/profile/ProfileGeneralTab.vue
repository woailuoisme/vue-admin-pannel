<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { SchemaForm, useFormSchema } from '@/components/form'
import { notify } from '@/components/notification'
import { resourceKeys, tryUseQueryClient } from '@/components/resource'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { overviewKeys } from '@/features/overview/keys'
import { useAuthStore } from '@/stores/auth'
import { createProfileFormNodes, profileValidationSchema, type ProfileFormValues } from './schemas'

const { t } = useI18n()
const authStore = useAuthStore()
const queryClient = tryUseQueryClient()

const schema = createProfileFormNodes(t)

const formContext = useFormSchema<ProfileFormValues>({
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
        queryClient.invalidateQueries({ queryKey: [...resourceKeys.all('users')] }),
        queryClient.invalidateQueries({ queryKey: [...overviewKeys.all] }),
      ])
    }
    notify.success(t('profile.saveSuccess'))
  },
})

function handleReset() {
  formContext.reset({
    name: authStore.user?.name ?? '',
    email: authStore.user?.email ?? '',
  })
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ t('profile.generalTitle') }}</CardTitle>
      <CardDescription>{{ t('profile.generalDescription') }}</CardDescription>
    </CardHeader>

    <CardContent>
      <SchemaForm :schema="schema" :context="formContext">
        <template #footer>
          <div class="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              :disabled="!formContext.isDirty.value || formContext.isSubmitting.value"
              @click="handleReset"
            >
              {{ t('profile.resetChanges') }}
            </Button>
            <Button
              type="submit"
              :disabled="!formContext.isDirty.value || formContext.isSubmitting.value"
            >
              <Spinner v-if="formContext.isSubmitting.value" data-icon="inline-start" />
              {{ t('profile.saveProfile') }}
            </Button>
          </div>
        </template>
      </SchemaForm>
    </CardContent>
  </Card>
</template>
