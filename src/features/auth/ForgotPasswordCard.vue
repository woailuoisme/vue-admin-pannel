<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowLeft, Check } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { navigateSafely, tryUseRoute, tryUseRouter } from '@/router/navigation'
import { notify } from '@/components/notification'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isApiError } from '@/lib/api-error'
import { m } from '@/paraglide/messages'
import AuthCardShell from './components/AuthCardShell.vue'
import AuthSubmitButton from './components/AuthSubmitButton.vue'
import DemoAccountButtons from './components/DemoAccountButtons.vue'
import EmailOtpSendStep from './components/EmailOtpSendStep.vue'
import EmailOtpVerifyStep from './components/EmailOtpVerifyStep.vue'
import { resetPasswordWithOtp, verifyEmailOtp } from './api'
import { buildRedirectQuery, DEMO_ACCOUNTS, readRememberedEmail, resolveQueryEmail, rethrowAuthError } from './helpers'
import { resetPasswordSchema, type ResetPasswordFormValues } from './schemas'
import { useEmailOtpFlow } from './useEmailOtpFlow'

const router = tryUseRouter()
const route = tryUseRoute()

const initialEmail = resolveQueryEmail(route) ?? readRememberedEmail() ?? ''

const step = shallowRef<'send' | 'verify' | 'reset'>('send')
const resetToken = shallowRef('')
const errorSignal = shallowRef<unknown>(null)

const otpFlow = useEmailOtpFlow({
  purpose: 'reset-password',
  initialEmail,
  onResendError: (error) => {
    errorSignal.value = error
  },
})

const resetFormContext = useAppForm<ResetPasswordFormValues>({
  defaultValues: {
    newPassword: '',
    confirmPassword: '',
  },
  schema: resetPasswordSchema,
  onSubmit: async (values) => {
    try {
      await resetPasswordWithOtp({
        email: otpFlow.email.value,
        resetToken: resetToken.value,
        newPassword: values.newPassword,
      })
      notify.success(m.auth_reset_password_success())
      if (router) {
        await navigateSafely(
          router,
          {
            path: '/login',
            query: buildRedirectQuery(route, { email: otpFlow.email.value }),
          },
          notify.error,
          m.auth_reset_password_failed(),
          { replace: true },
        )
      }
    } catch (error) {
      if (isApiError(error) && error.isValidationError && error.errors) {
        const nonFieldMsg = error.errors.resetToken?.[0] ?? error.errors.email?.[0]
        if (nonFieldMsg) {
          throw new Error(nonFieldMsg, { cause: error })
        }
      }
      rethrowAuthError(error, m.auth_reset_password_failed())
    }
  },
})

const steps = computed(() => [
  { key: 'send' as const, index: 1, label: m.auth_forgot_step_email() },
  { key: 'verify' as const, index: 2, label: m.auth_forgot_step_verify() },
  { key: 'reset' as const, index: 3, label: m.auth_forgot_step_reset() },
])

const activeStepIndex = computed(() => steps.value.findIndex((item) => item.key === step.value))

const backToLoginTo = computed(() => ({
  path: '/login',
  query: buildRedirectQuery(route, {
    email: otpFlow.email.value || undefined,
  }),
}))

async function handleSendOtp(payload: { email: string; rememberMe: boolean }) {
  await otpFlow.sendCode(payload.email)
  step.value = 'verify'
}

async function handleVerifyOtp(otp: string) {
  const res = await verifyEmailOtp({
    email: otpFlow.email.value,
    otp,
    purpose: 'reset-password',
  })
  resetToken.value = res.resetToken ?? ''
  otpFlow.resetDebugOtp()
  errorSignal.value = null
  step.value = 'reset'
}

function handleChangeEmail() {
  otpFlow.resetDebugOtp()
  resetToken.value = ''
  errorSignal.value = null
  step.value = 'send'
}

function fillDemoEmail(role: 'admin' | 'viewer') {
  otpFlow.email.value = DEMO_ACCOUNTS[role].email
}
</script>

<template>
  <AuthCardShell
    :title="m.auth_forgot_title()"
    :description="m.auth_forgot_description()"
    :error-signal="step === 'reset' ? resetFormContext.submitError.value : errorSignal"
  >
    <div class="flex flex-col gap-5">
      <div class="flex items-center justify-between gap-2">
        <Badge
          v-for="(item, idx) in steps"
          :key="item.key"
          :variant="idx === activeStepIndex ? 'default' : idx < activeStepIndex ? 'secondary' : 'outline'"
          class="flex-1 justify-center gap-1"
        >
          <Check v-if="idx < activeStepIndex" />
          <span v-else>{{ item.index }}.</span>
          <span class="truncate">{{ item.label }}</span>
        </Badge>
      </div>

      <EmailOtpSendStep
        v-if="step === 'send'"
        v-model:email="otpFlow.email.value"
        :on-send="handleSendOtp"
        @error-change="(err) => (errorSignal = err)"
      />

      <EmailOtpVerifyStep
        v-else-if="step === 'verify'"
        :email="otpFlow.email.value"
        :debug-otp="otpFlow.debugOtp.value"
        :cooldown-seconds="otpFlow.cooldownSeconds.value"
        :resending="otpFlow.resending.value"
        :submit-label="m.auth_otp_verify_submit()"
        :on-verify="handleVerifyOtp"
        @change-email="handleChangeEmail"
        @resend="otpFlow.resendCode"
        @error-change="(err) => (errorSignal = err)"
      />

      <AppForm v-else :context="resetFormContext">
        <FormField name="newPassword" :label="m.profile_new_password_label()">
          <template #default="{ ariaBind, value, setValue }">
            <Input
              v-bind="ariaBind"
              type="password"
              autocomplete="new-password"
              :placeholder="m.profile_new_password_placeholder()"
              :model-value="String(value ?? '')"
              @update:model-value="setValue"
            />
          </template>
        </FormField>

        <FormField name="confirmPassword" :label="m.profile_confirm_password_label()">
          <template #default="{ ariaBind, value, setValue }">
            <Input
              v-bind="ariaBind"
              type="password"
              autocomplete="new-password"
              :placeholder="m.profile_confirm_password_placeholder()"
              :model-value="String(value ?? '')"
              @update:model-value="setValue"
            />
          </template>
        </FormField>

        <template #footer="{ isSubmitting }">
          <AuthSubmitButton :label="m.auth_reset_password_submit()" :submitting="isSubmitting" />
        </template>
      </AppForm>
    </div>

    <template #footer>
      <DemoAccountButtons v-if="step === 'send'" :title="m.auth_demo_email_section()" @select="fillDemoEmail" />

      <Button as-child variant="ghost" size="sm" class="w-full">
        <RouterLink :to="backToLoginTo">
          <ArrowLeft data-icon="inline-start" />
          {{ m.auth_back_to_login() }}
        </RouterLink>
      </Button>
    </template>
  </AuthCardShell>
</template>
