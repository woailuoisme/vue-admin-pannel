<route lang="yaml">
meta:
  layout: auth
  public: true
</route>

<script setup lang="ts">
import { shallowRef } from 'vue'
import { useForm } from '@tanstack/vue-form'
import { ShieldCheck, UserCheck } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import { useAuthStore } from '@/stores/auth'

const loginSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码至少需要 6 个字符'),
})

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const submitError = shallowRef<string | null>(null)
const serverFieldErrors = shallowRef<Record<string, string[]>>({})

const form = useForm({
  defaultValues: {
    email: '',
    password: '',
  },
  validators: {
    onSubmit: loginSchema,
  },
  onSubmit: async ({ value }) => {
    submitError.value = null
    serverFieldErrors.value = {}
    try {
      const user = await authStore.signIn(value)
      toast.success(`欢迎回来，${user.name}`)
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
      await router.push(redirect)
    } catch (error) {
      if (isApiError(error)) {
        if (error.isValidationError && error.errors) {
          serverFieldErrors.value = error.errors
          return
        }
        submitError.value = error.message
        return
      }
      submitError.value = '登录请求失败，请稍后重试'
    }
  },
})

function fillDemo(role: 'admin' | 'viewer') {
  submitError.value = null
  serverFieldErrors.value = {}
  if (role === 'admin') {
    form.setFieldValue('email', 'admin@example.com')
    form.setFieldValue('password', 'Admin123!')
  } else {
    form.setFieldValue('email', 'viewer@example.com')
    form.setFieldValue('password', 'Viewer123!')
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-xl">{{ t('auth.title') }}</CardTitle>
      <CardDescription>{{ t('auth.description') }}</CardDescription>
    </CardHeader>

    <CardContent class="flex flex-col gap-5">
      <Alert v-if="submitError" variant="destructive">
        <AlertDescription>{{ submitError }}</AlertDescription>
      </Alert>

      <form class="flex flex-col gap-4" @submit.prevent="form.handleSubmit">
        <FieldGroup>
          <form.Field name="email">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverFieldErrors.email?.length)
                "
              >
                <FieldLabel for="login-email">{{ t('auth.email') }}</FieldLabel>
                <Input
                  id="login-email"
                  type="email"
                  autocomplete="email"
                  placeholder="admin@example.com"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverFieldErrors.email?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="
                    (field.state.meta.isTouched && field.state.meta.errors.length > 0) ||
                    Boolean(serverFieldErrors.email?.length)
                  "
                  :errors="
                    extractFormFieldErrors('email', field.state.meta.errors, serverFieldErrors)
                  "
                />
              </Field>
            </template>
          </form.Field>

          <form.Field name="password">
            <template #default="{ field }">
              <Field
                :data-invalid="
                  (field.state.meta.isTouched && !field.state.meta.isValid) ||
                  Boolean(serverFieldErrors.password?.length)
                "
              >
                <FieldLabel for="login-password">{{ t('auth.password') }}</FieldLabel>
                <Input
                  id="login-password"
                  type="password"
                  autocomplete="current-password"
                  placeholder="••••••"
                  :model-value="field.state.value"
                  :aria-invalid="
                    (field.state.meta.isTouched && !field.state.meta.isValid) ||
                    Boolean(serverFieldErrors.password?.length)
                  "
                  @blur="field.handleBlur"
                  @update:model-value="(val) => field.handleChange(String(val))"
                />
                <FieldError
                  v-if="
                    (field.state.meta.isTouched && field.state.meta.errors.length > 0) ||
                    Boolean(serverFieldErrors.password?.length)
                  "
                  :errors="
                    extractFormFieldErrors('password', field.state.meta.errors, serverFieldErrors)
                  "
                />
              </Field>
            </template>
          </form.Field>
        </FieldGroup>

        <form.Subscribe>
          <template #default="{ isSubmitting }">
            <Button type="submit" class="w-full" :disabled="isSubmitting">
              <Spinner v-if="isSubmitting" data-icon="inline-start" />
              {{ t('auth.submit') }}
            </Button>
          </template>
        </form.Subscribe>
      </form>
    </CardContent>

    <Separator />

    <CardFooter class="flex flex-col items-stretch gap-3 pt-4">
      <p class="text-xs font-medium text-muted-foreground">
        {{ t('auth.demoSection') }}
      </p>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" size="sm" @click="fillDemo('admin')">
          <ShieldCheck data-icon="inline-start" />
          {{ t('auth.demoAdmin') }}
        </Button>
        <Button type="button" variant="outline" size="sm" @click="fillDemo('viewer')">
          <UserCheck data-icon="inline-start" />
          {{ t('auth.demoViewer') }}
        </Button>
      </div>
    </CardFooter>
  </Card>
</template>
