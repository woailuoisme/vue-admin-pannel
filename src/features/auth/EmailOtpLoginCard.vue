<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ArrowLeft } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { navigateSafely, tryUseRoute, tryUseRouter } from '@/router/navigation'
import { notify } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { resolveSafeRedirect } from '@/lib/url'
import { m } from '@/paraglide/messages'
import { useAuthStore } from '@/stores/auth'
import AuthCardShell from './components/AuthCardShell.vue'
import DemoAccountButtons from './components/DemoAccountButtons.vue'
import EmailOtpSendStep from './components/EmailOtpSendStep.vue'
import EmailOtpVerifyStep from './components/EmailOtpVerifyStep.vue'
import {
  buildRedirectQuery,
  clearRememberedEmail,
  DEMO_ACCOUNTS,
  readRememberedEmail,
  resolveQueryEmail,
  saveRememberedEmail,
} from './helpers'
import { useEmailOtpFlow } from './useEmailOtpFlow'

const authStore = useAuthStore()
const router = tryUseRouter()
const route = tryUseRoute()

const rememberedEmail = readRememberedEmail()

const step = shallowRef<'send' | 'verify'>('send')
const rememberMe = shallowRef(Boolean(rememberedEmail))
const errorSignal = shallowRef<unknown>(null)

const otpFlow = useEmailOtpFlow({
  purpose: 'sign-in',
  initialEmail: resolveQueryEmail(route) ?? rememberedEmail ?? '',
  onResendError: (error) => {
    errorSignal.value = error
  },
})

watch(rememberMe, (checked) => {
  if (!checked) {
    clearRememberedEmail()
  }
})

const passwordLoginTo = computed(() => ({
  path: '/login',
  query: buildRedirectQuery(route, {
    email: otpFlow.email.value || undefined,
  }),
}))

async function handleSendOtp(payload: { email: string; rememberMe: boolean }) {
  rememberMe.value = payload.rememberMe
  await otpFlow.sendCode(payload.email)
  step.value = 'verify'
}

async function handleVerifyAndSignIn(otp: string) {
  const user = await authStore.signInWithEmailOtp({
    email: otpFlow.email.value,
    otp,
    rememberMe: rememberMe.value,
  })
  if (rememberMe.value) {
    saveRememberedEmail(otpFlow.email.value)
  } else {
    clearRememberedEmail()
  }
  notify.success(m.auth_welcome_back({ name: user.name }))
  if (router) {
    await navigateSafely(router, resolveSafeRedirect(route?.query.redirect, '/'), notify.error, m.auth_login_failed(), {
      replace: true,
    })
  }
}

function handleChangeEmail() {
  otpFlow.resetDebugOtp()
  errorSignal.value = null
  step.value = 'send'
}

function fillDemoEmail(role: 'admin' | 'viewer') {
  otpFlow.email.value = DEMO_ACCOUNTS[role].email
}
</script>

<template>
  <AuthCardShell
    :title="m.auth_otp_login_title()"
    :description="m.auth_otp_login_description()"
    :error-signal="errorSignal"
  >
    <EmailOtpSendStep
      v-if="step === 'send'"
      v-model:email="otpFlow.email.value"
      v-model:remember-me="rememberMe"
      show-remember-me
      :on-send="handleSendOtp"
      @error-change="(err) => (errorSignal = err)"
    />

    <EmailOtpVerifyStep
      v-else
      :email="otpFlow.email.value"
      :debug-otp="otpFlow.debugOtp.value"
      :cooldown-seconds="otpFlow.cooldownSeconds.value"
      :resending="otpFlow.resending.value"
      :submit-label="m.auth_otp_login_submit()"
      :on-verify="handleVerifyAndSignIn"
      @change-email="handleChangeEmail"
      @resend="otpFlow.resendCode"
      @error-change="(err) => (errorSignal = err)"
    />

    <template #footer>
      <DemoAccountButtons v-if="step === 'send'" :title="m.auth_demo_email_section()" @select="fillDemoEmail" />

      <Button as-child variant="ghost" size="sm" class="w-full">
        <RouterLink :to="passwordLoginTo">
          <ArrowLeft data-icon="inline-start" />
          {{ m.auth_password_login_entry() }}
        </RouterLink>
      </Button>
    </template>
  </AuthCardShell>
</template>
