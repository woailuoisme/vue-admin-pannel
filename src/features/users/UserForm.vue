<script setup lang="ts">
import { computed } from 'vue'
import { AppForm, FormField, SelectControl, useAppForm, type FormOperation } from '@/components/form'
import { Input } from '@/components/ui/input'
import { FieldGroup } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { userFormSchema, type UserFormValues } from './schemas'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from './status'
import { m } from '@/paraglide/messages'

const {
  defaultValues,
  operation = 'create',
  onSubmit,
} = defineProps<{
  defaultValues: UserFormValues
  operation?: FormOperation
  onSubmit: (values: UserFormValues) => Promise<void> | void
}>()

const roleOptions = computed(() => USER_ROLE_CATALOG.toOptions())
const statusOptions = computed(() => USER_STATUS_CATALOG.toOptions())

const form = useAppForm<UserFormValues>({
  defaultValues: () => defaultValues,
  schema: userFormSchema,
  operation: () => operation,
  onSubmit,
})
</script>

<template>
  <AppForm :context="form" hide-submit-footer>
    <FieldGroup class="grid grid-cols-1 gap-4 @sm:grid-cols-2">
      <FormField name="name" :label="m.users_form_name_label()">
        <template #default="{ ariaBind, value, setValue }">
          <Input
            v-bind="ariaBind"
            :placeholder="m.users_form_name_placeholder()"
            :model-value="String(value ?? '')"
            @update:model-value="setValue"
          />
        </template>
      </FormField>

      <FormField name="email" :label="m.users_form_email_label()">
        <template #default="{ ariaBind, value, setValue }">
          <Input
            v-bind="ariaBind"
            type="email"
            :placeholder="m.users_form_email_placeholder()"
            :model-value="String(value ?? '')"
            @update:model-value="setValue"
          />
        </template>
      </FormField>

      <FormField name="role" :label="m.users_form_role_label()">
        <template #default="{ controlBind }">
          <SelectControl v-bind="controlBind" :options="roleOptions" />
        </template>
      </FormField>

      <FormField name="status" :label="m.users_form_status_label()">
        <template #default="{ controlBind }">
          <SelectControl v-bind="controlBind" :options="statusOptions" />
        </template>
      </FormField>

      <FormField
        name="emailVerified"
        :label="m.users_form_email_verified_label()"
        :description="m.users_form_email_verified_hint()"
        span="full"
      >
        <template #default="{ id, value, setValue, disabled }">
          <Switch
            :id="id"
            :model-value="Boolean(value)"
            :disabled="disabled"
            @update:model-value="(next) => setValue(Boolean(next))"
          />
        </template>
      </FormField>
    </FieldGroup>
  </AppForm>
</template>
