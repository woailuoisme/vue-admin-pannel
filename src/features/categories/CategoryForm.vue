<script setup lang="ts">
import { computed } from 'vue'
import {
  AppForm,
  FormField,
  NumberControl,
  SelectControl,
  TextareaAutosize,
  useAppForm,
  type FormOperation,
  type SelectOption,
} from '@/components/form'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { CategoryItem } from './api'
import { categoryFormSchema, NO_PARENT_VALUE, type CategoryFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const {
  defaultValues,
  operation = 'create',
  availableParents,
  onSubmit,
} = defineProps<{
  defaultValues: CategoryFormValues
  operation?: FormOperation
  availableParents: readonly CategoryItem[]
  onSubmit: (values: CategoryFormValues) => Promise<void> | void
}>()

const parentOptions = computed<readonly SelectOption[]>(() => [
  { label: m.categories_form_root_option(), value: NO_PARENT_VALUE },
  ...availableParents.map((cat) => ({
    label: cat.name,
    value: cat.id,
  })),
])

const form = useAppForm<CategoryFormValues>({
  defaultValues: () => defaultValues,
  schema: categoryFormSchema,
  operation: () => operation,
  onSubmit,
})
</script>

<template>
  <AppForm :context="form" hide-submit-footer>
    <FieldGroup class="grid grid-cols-1 gap-4 @sm:grid-cols-2">
      <FormField name="name" :label="m.categories_form_name_label()">
        <template #default="{ ariaBind, value, setValue }">
          <Input
            v-bind="ariaBind"
            :placeholder="m.categories_form_name_placeholder()"
            :model-value="String(value ?? '')"
            @update:model-value="setValue"
          />
        </template>
      </FormField>

      <FormField name="slug" :label="m.categories_form_slug_label()" :hint="m.categories_form_slug_hint()">
        <template #default="{ ariaBind, value, setValue }">
          <Input
            v-bind="ariaBind"
            :placeholder="m.categories_form_slug_placeholder()"
            :model-value="String(value ?? '')"
            @update:model-value="setValue"
          />
        </template>
      </FormField>

      <FormField name="parentId" :label="m.categories_form_parent_label()">
        <template #default="{ controlBind }">
          <SelectControl v-bind="controlBind" :options="parentOptions" />
        </template>
      </FormField>

      <FormField name="sortOrder" :label="m.categories_form_sort_label()">
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" :min="0" :max="9999" :step="1" />
        </template>
      </FormField>

      <FormField name="description" :label="m.categories_form_desc_label()" span="full">
        <template #default="{ controlBind }">
          <TextareaAutosize v-bind="controlBind" :placeholder="m.categories_form_desc_placeholder()" :rows="3" />
        </template>
      </FormField>

      <FormField
        name="isActive"
        :label="m.categories_form_active_label()"
        :description="m.categories_form_active_hint()"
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
