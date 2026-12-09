<script setup lang="ts">
import { computed, watch } from 'vue'
import { Mail } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { navigateSafely, tryUseRoute, tryUseRouter } from '@/router/navigation'
import { notify } from '@/components/notification'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { resolveSafeRedirect } from '@/lib/url'
import { m } from '@/paraglide/messages'
import { useAuthStore } from '@/stores/auth'
import AuthCardShell from './components/AuthCardShell.vue'
import AuthSubmitButton from './components/AuthSubmitButton.vue'
import DemoAccountButtons from './components/DemoAccountButtons.vue'
import {
  buildRedirectQuery,
  clearRememberedEmail,
  DEMO_ACCOUNTS,
  readRememberedEmail,
  resolveQueryEmail,
  rethrowAuthError,
  saveRememberedEmail,
} from './helpers'
import { loginSchema, type LoginFormValues } from './schemas'

const authStore = useAuthStore()
const router = tryUseRouter()
const route = tryUseRoute()

const rememberedEmail = readRememberedEmail()

const formContext = useAppForm<LoginFormValues>({
  defaultValues: {
    email: resolveQueryEmail(route) ?? rememberedEmail ?? '',
    password: '',
    rememberMe: Boolean(rememberedEmail),
  },
  schema: loginSchema,
  onSubmit: async (values) => {
    try {
      const user = await authStore.signIn(values)
      if (values.rememberMe) {
        saveRememberedEmail(values.email)
      } else {
        clearRememberedEmail()
      }
      notify.success(m.auth_welcome_back({ name: user.name }))
      const redirect = resolveSafeRedirect(route?.query.redirect, '/')
      if (router) {
        await navigateSafely(router, redirect, notify.error, m.auth_login_failed(), { replace: true })
      }
    } catch (error) {
      rethrowAuthError(error, m.auth_login_failed())
    }
  },
})

watch(
  () => formContext.values.value.rememberMe,
  (checked) => {
    if (!checked) {
      clearRememberedEmail()
    }
  },
)

const forgotPasswordTo = computed(() => ({
  path: '/forgot-password',
  query: buildRedirectQuery(route, {
    email: formContext.values.value.email.trim() || undefined,
  }),
}))

const otpLoginTo = computed(() => ({
  path: '/otp-login',
  query: buildRedirectQuery(route, {
    email: formContext.values.value.email.trim() || undefined,
  }),
}))

function fillDemo(role: 'admin' | 'viewer') {
  const demo = DEMO_ACCOUNTS[role]
  formContext.reset({
    email: demo.email,
    password: demo.password,
    rememberMe: formContext.values.value.rememberMe,
  })
}
</script>

<template>
  <AuthCardShell
    :title="m.auth_title()"
    :description="m.auth_description()"
    :error-signal="formContext.submitError.value"
  >
    <div class="flex flex-col gap-4">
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

        <FormField name="password" :label="m.auth_password()">
          <template #default="{ ariaBind, value, setValue }">
            <Input
              v-bind="ariaBind"
              type="password"
              autocomplete="current-password"
              placeholder="••••••"
              :model-value="String(value ?? '')"
              @update:model-value="setValue"
            />
          </template>
        </FormField>

        <template #footer="{ isSubmitting }">
          <div class="flex flex-col gap-4">
            <div class="flex items-center justify-between gap-2">
              <FormField name="rememberMe" class="w-auto">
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

              <Button as-child variant="link" size="sm">
                <RouterLink :to="forgotPasswordTo">
                  {{ m.auth_forgot_password() }}
                </RouterLink>
              </Button>
            </div>

            <AuthSubmitButton :label="m.auth_submit()" :submitting="isSubmitting" />
          </div>
        </template>
      </AppForm>

      <div class="flex items-center gap-3">
        <Separator class="flex-1" />
        <span class="text-xs text-muted-foreground uppercase">{{ m.auth_or_divider() }}</span>
        <Separator class="flex-1" />
      </div>

      <Button as-child variant="outline" class="w-full">
        <RouterLink :to="otpLoginTo">
          <Mail data-icon="inline-start" />
          {{ m.auth_otp_login_entry() }}
        </RouterLink>
      </Button>
    </div>

    <template #footer>
      <DemoAccountButtons :title="m.auth_demo_section()" @select="fillDemo" />
    </template>
  </AuthCardShell>
</template>
