<script setup lang="ts">
import { watch } from 'vue'
import { KeyRound, RefreshCw } from '@lucide/vue'
import { AppForm, FormField, OtpControl, useAppForm } from '@/components/form'
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { m } from '@/paraglide/messages'
import AuthSubmitButton from './AuthSubmitButton.vue'
import { rethrowAuthError } from '../helpers'
import { verifyOtpSchema, type VerifyOtpFormValues } from '../schemas'

const {
  email,
  debugOtp = null,
  cooldownSeconds = 0,
  resending = false,
  submitLabel,
  onVerify,
} = defineProps<{
  email: string
  debugOtp?: string | null
  cooldownSeconds?: number
  resending?: boolean
  submitLabel: string
  onVerify: (otp: string) => Promise<void>
}>()

const emit = defineEmits<{
  changeEmail: []
  resend: []
  errorChange: [error: unknown]
}>()

const formContext = useAppForm<VerifyOtpFormValues>({
  defaultValues: {
    otp: '',
  },
  schema: verifyOtpSchema,
  onSubmit: async (values) => {
    try {
      await onVerify(values.otp)
    } catch (error) {
      rethrowAuthError(error, m.auth_otp_failed())
    }
  },
})

watch(
  () => formContext.submitError.value,
  (error) => {
    emit('errorChange', error)
  },
)

function fillDebugOtp() {
  if (!debugOtp) return
  formContext.setFieldValue('otp', debugOtp)
  formContext.clearFieldError('otp')
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-muted-foreground">
      {{ m.auth_otp_sent_description({ email }) }}
    </p>

    <Alert v-if="debugOtp">
      <KeyRound />
      <AlertDescription>
        <code class="font-mono text-xs">{{ m.auth_otp_demo_hint({ code: debugOtp }) }}</code>
      </AlertDescription>
      <AlertAction>
        <Button type="button" variant="outline" size="xs" @click="fillDebugOtp">
          {{ m.auth_otp_demo_fill() }}
        </Button>
      </AlertAction>
    </Alert>

    <AppForm :context="formContext">
      <FormField name="otp" :label="m.auth_otp_code()" omit-label-for>
        <template #default="{ controlBind }">
          <OtpControl v-bind="controlBind" :length="6" />
        </template>
      </FormField>

      <template #footer="{ isSubmitting }">
        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <Button type="button" variant="link" size="sm" @click="emit('changeEmail')">
              {{ m.auth_otp_change_email() }}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              :disabled="cooldownSeconds > 0 || resending"
              @click="emit('resend')"
            >
              <Spinner v-if="resending" data-icon="inline-start" />
              <RefreshCw v-else data-icon="inline-start" />
              {{
                cooldownSeconds > 0
                  ? m.auth_resend_otp_countdown({ seconds: String(cooldownSeconds) })
                  : m.auth_resend_otp()
              }}
            </Button>
          </div>

          <AuthSubmitButton :label="submitLabel" :submitting="isSubmitting" />
        </div>
      </template>
    </AppForm>
  </div>
</template>
