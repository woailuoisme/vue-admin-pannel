<script setup lang="ts">
import { watch } from 'vue'
import { SchemaForm, useFormSchema } from '@/components/form'
import { notify } from '@/components/notification'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { overviewKeys } from '@/features/overview/keys'
import { usersKeys } from '@/features/users/api'
import { tryUseQueryClient } from '@/lib/query'
import { useAuthStore } from '@/stores/auth'
import { createProfileFormNodes, profileValidationSchema, type ProfileFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const emit = defineEmits<{
  'dirty-change': [dirty: boolean]
}>()

const authStore = useAuthStore()
const queryClient = tryUseQueryClient()

const schema = createProfileFormNodes()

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
      <SchemaForm
        :schema="schema"
        :context="formContext"
        :submit-label="m.profile_save_profile()"
        hide-submit-footer
        floating-unsaved-bar
        warn-on-unsaved-changes
      />
    </CardContent>
  </Card>
</template>
