<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { Mail } from '@lucide/vue'
import { SchemaForm, useFormSchema } from '@/components/form'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { m } from '@/paraglide/messages'
import AuthSubmitButton from './AuthSubmitButton.vue'
import { rethrowAuthError } from '../helpers'
import { buildSendOtpFormSchema, sendOtpSchema, type SendOtpFormValues } from '../schemas'

const { showRememberMe = false, onSend } = defineProps<{
  showRememberMe?: boolean
  onSend: (payload: SendOtpFormValues) => Promise<void>
}>()

const emailModel = defineModel<string>('email', { default: '' })
const rememberMeModel = defineModel<boolean>('rememberMe', { default: false })

const emit = defineEmits<{
  errorChange: [error: unknown]
}>()

const rememberMeId = useId()

const formContext = useFormSchema<SendOtpFormValues>({
  defaultValues: {
    email: emailModel.value,
    rememberMe: rememberMeModel.value,
  },
  schema: sendOtpSchema,
  onSubmit: async (values) => {
    try {
      await onSend(values)
    } catch (error) {
      rethrowAuthError(error, m.auth_otp_failed())
    }
  },
})

watch(emailModel, (next) => {
  if (next !== formContext.values.value.email) {
    formContext.setFieldValue('email', next)
  }
})

watch(
  () => formContext.values.value.email,
  (next) => {
    if (next !== emailModel.value) {
      emailModel.value = next
    }
  },
)

watch(rememberMeModel, (next) => {
  if (next !== formContext.values.value.rememberMe) {
    formContext.setFieldValue('rememberMe', next)
  }
})

watch(
  () => formContext.values.value.rememberMe,
  (next) => {
    if (next !== rememberMeModel.value) {
      rememberMeModel.value = next
    }
  },
)

watch(
  () => formContext.submitError.value,
  (error) => {
    emit('errorChange', error)
  },
)

const schema = computed(() => buildSendOtpFormSchema())
</script>

<template>
  <SchemaForm :schema="schema" :context="formContext">
    <template #footer="{ isSubmitting }">
      <div class="flex flex-col gap-3">
        <Field v-if="showRememberMe" orientation="horizontal">
          <Checkbox
            :id="rememberMeId"
            :model-value="formContext.values.value.rememberMe"
            @update:model-value="(next) => formContext.setFieldValue('rememberMe', Boolean(next))"
          />
          <FieldLabel :for="rememberMeId" class="font-normal">
            {{ m.auth_remember_me() }}
          </FieldLabel>
        </Field>

        <AuthSubmitButton :label="m.auth_send_otp_submit()" :submitting="isSubmitting">
          <template #icon>
            <Mail data-icon="inline-start" />
          </template>
        </AuthSubmitButton>
      </div>
    </template>
  </SchemaForm>
</template>
