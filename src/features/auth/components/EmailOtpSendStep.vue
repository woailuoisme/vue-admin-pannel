<script setup lang="ts">
import { watch } from 'vue'
import { Mail } from '@lucide/vue'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { m } from '@/paraglide/messages'
import AuthSubmitButton from './AuthSubmitButton.vue'
import { rethrowAuthError } from '../helpers'
import { sendOtpSchema, type SendOtpFormValues } from '../schemas'

const { showRememberMe = false, onSend } = defineProps<{
  showRememberMe?: boolean
  onSend: (payload: SendOtpFormValues) => Promise<void>
}>()

const emailModel = defineModel<string>('email', { default: '' })
const rememberMeModel = defineModel<boolean>('rememberMe', { default: false })

const emit = defineEmits<{
  errorChange: [error: unknown]
}>()

const formContext = useAppForm<SendOtpFormValues>({
  defaultValues: () => ({
    email: emailModel.value,
    rememberMe: rememberMeModel.value,
  }),
  schema: sendOtpSchema,
  onSubmit: async (values) => {
    try {
      await onSend(values)
    } catch (error) {
      rethrowAuthError(error, m.auth_otp_failed())
    }
  },
})

watch(emailModel, (external) => {
  if (external !== formContext.values.value.email) {
    formContext.setFieldValue('email', external)
  }
})

watch(
  () => formContext.values.value.email,
  (internal) => {
    if (internal !== emailModel.value) {
      emailModel.value = internal
    }
  },
)

watch(rememberMeModel, (external) => {
  if (external !== formContext.values.value.rememberMe) {
    formContext.setFieldValue('rememberMe', external)
  }
})

watch(
  () => formContext.values.value.rememberMe,
  (internal) => {
    if (internal !== rememberMeModel.value) {
      rememberMeModel.value = internal
    }
  },
)

watch(
  () => formContext.submitError.value,
  (error) => {
    emit('errorChange', error)
  },
)
</script>

<template>
  <AppForm :context="formContext">
    <FormField name="email" :label="m.auth_email()">
      <template #default="{ ariaBind, value, setValue }">
        <Input
          v-bind="ariaBind"
          type="email"
          autocomplete="email"
          :placeholder="m.auth_email_placeholder()"
          :model-value="String(value ?? '')"
          @update:model-value="setValue"
        />
      </template>
    </FormField>

    <template #footer="{ isSubmitting }">
      <div class="flex flex-col gap-3">
        <FormField v-if="showRememberMe" name="rememberMe" class="w-auto">
          <template #default="{ id, ariaBind, value, setValue }">
            <div class="flex items-center gap-2">
              <Checkbox
                v-bind="ariaBind"
                :model-value="Boolean(value)"
                @update:model-value="(next) => setValue(Boolean(next))"
              />
              <FieldLabel :for="id" class="font-normal">
                {{ m.auth_remember_me() }}
              </FieldLabel>
            </div>
          </template>
        </FormField>

        <AuthSubmitButton :label="m.auth_send_otp_submit()" :submitting="isSubmitting">
          <template #icon>
            <Mail data-icon="inline-start" />
          </template>
        </AuthSubmitButton>
      </div>
    </template>
  </AppForm>
</template>
