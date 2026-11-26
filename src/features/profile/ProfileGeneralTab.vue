<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SchemaForm, useFormSchema } from '@/components/form'
import { notify } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { useAuthStore } from '@/stores/auth'
import { createProfileFormNodes, profileValidationSchema, type ProfileFormValues } from './schemas'

const { t } = useI18n()
const authStore = useAuthStore()

const schema = computed(() => createProfileFormNodes(t))

const formContext = useFormSchema<ProfileFormValues>({
  defaultValues: {
    name: authStore.user?.name ?? '',
    email: authStore.user?.email ?? '',
  },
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
    notify.success(t('profile.saveSuccess'))
  },
})

watch(
  () => [authStore.user?.name ?? '', authStore.user?.email ?? ''] as const,
  ([name, email]) => {
    formContext.reset({ name, email })
  },
)

const isDirty = computed(() => formContext.isDirty.value)
const isSubmitting = computed(() => formContext.isSubmitting.value)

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
      <SchemaForm :schema="schema" :context="formContext" operation="edit">
        <template #footer>
          <div class="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              :disabled="!isDirty || isSubmitting"
              @click="handleReset"
            >
              {{ t('profile.resetChanges') }}
            </Button>
            <Button type="submit" :disabled="!isDirty || isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ t('profile.saveProfile') }}
            </Button>
          </div>
        </template>
      </SchemaForm>
    </CardContent>
  </Card>
</template>
