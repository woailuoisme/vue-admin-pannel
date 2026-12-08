<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { Mail } from '@lucide/vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { notify } from '@/components/notification'
import { SchemaForm, useFormSchema } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { m } from '@/paraglide/messages'
import { resolveSafeRedirect } from '@/router/permission'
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
import { buildLoginFormSchema, loginSchema, type LoginFormValues } from './schemas'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const rememberMeId = useId()

const rememberedEmail = readRememberedEmail()

const formContext = useFormSchema<LoginFormValues>({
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
      const redirect = resolveSafeRedirect(route.query.redirect, '/')
      await router.replace(redirect)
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

const schema = computed(() => buildLoginFormSchema())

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
      <SchemaForm :schema="schema" :context="formContext">
        <template #footer="{ isSubmitting }">
          <div class="flex flex-col gap-4">
            <div class="flex items-center justify-between gap-2">
              <Field orientation="horizontal" class="w-auto">
                <Checkbox
                  :id="rememberMeId"
                  :model-value="formContext.values.value.rememberMe"
                  @update:model-value="(next) => formContext.setFieldValue('rememberMe', Boolean(next))"
                />
                <FieldLabel :for="rememberMeId" class="font-normal">
                  {{ m.auth_remember_me() }}
                </FieldLabel>
              </Field>

              <Button as-child variant="link" size="sm">
                <RouterLink :to="forgotPasswordTo">
                  {{ m.auth_forgot_password() }}
                </RouterLink>
              </Button>
            </div>

            <AuthSubmitButton :label="m.auth_submit()" :submitting="isSubmitting" />
          </div>
        </template>
      </SchemaForm>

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
