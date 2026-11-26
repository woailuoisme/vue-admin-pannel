<script setup lang="ts">
import { computed } from 'vue'
import { ShieldCheck, UserCheck } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { notify } from '@/components/notification'
import { z } from 'zod'
import { SchemaForm, textInput, useFormSchema, type FormSchemaNode } from '@/components/form'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { isApiError } from '@/lib/api-error'
import { i18n } from '@/locales'
import { useAuthStore } from '@/stores/auth'

type LoginFormValues = {
  email: string
  password: string
}

const loginSchema = z.object({
  email: z.email({ error: () => i18n.global.t('validation.emailInvalid') }),
  password: z.string().min(6, { error: () => i18n.global.t('validation.passwordMin') }),
})

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const formContext = useFormSchema<LoginFormValues>({
  defaultValues: {
    email: '',
    password: '',
  },
  schema: loginSchema,
  onSubmit: async (values) => {
    try {
      const user = await authStore.signIn(values)
      notify.success(t('auth.welcomeBack', { name: user.name }))
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
      await router.push(redirect)
    } catch (error) {
      if (isApiError(error) || error instanceof Error) {
        throw error
      }
      throw new Error(t('auth.loginFailed'), { cause: error })
    }
  },
})

const schema = computed<FormSchemaNode<LoginFormValues>[]>(() => [
  textInput<LoginFormValues>({
    name: 'email',
    type: 'email',
    autocomplete: 'email',
    label: () => t('auth.email'),
    placeholder: 'admin@example.com',
    required: true,
  }),
  textInput<LoginFormValues>({
    name: 'password',
    type: 'password',
    autocomplete: 'current-password',
    revealable: true,
    label: () => t('auth.password'),
    placeholder: '••••••',
    required: true,
  }),
])

function fillDemo(role: 'admin' | 'viewer') {
  formContext.reset(
    role === 'admin'
      ? { email: 'admin@example.com', password: 'Admin123!' }
      : { email: 'viewer@example.com', password: 'Viewer123!' },
  )
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-xl">{{ t('auth.title') }}</CardTitle>
      <CardDescription>{{ t('auth.description') }}</CardDescription>
    </CardHeader>

    <CardContent>
      <SchemaForm :schema="schema" :context="formContext">
        <template #footer="{ isSubmitting }">
          <Button type="submit" class="w-full" :disabled="isSubmitting">
            <Spinner v-if="isSubmitting" data-icon="inline-start" />
            {{ t('auth.submit') }}
          </Button>
        </template>
      </SchemaForm>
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
