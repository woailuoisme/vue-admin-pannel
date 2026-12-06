<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { ShieldCheck, UserCheck } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import { motion, useAnimate, useReducedMotion } from 'motion-v'
import { notify } from '@/components/notification'
import { z } from 'zod'
import { SchemaForm, TextInput, useFormSchema, type FormSchemaInput } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { isApiError } from '@/lib/api-error'
import { createEmailSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'
import { resolveSafeRedirect } from '@/router/permission'
import { useAuthStore } from '@/stores/auth'

type LoginFormValues = {
  email: string
  password: string
}

const loginSchema = z.object({
  email: createEmailSchema(),
  password: z.string().min(
    6,
    zMsg(() => m.validation_password_min()),
  ),
})

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

const formContext = useFormSchema<LoginFormValues>({
  defaultValues: {
    email: '',
    password: '',
  },
  schema: loginSchema,
  onSubmit: async (values) => {
    try {
      const user = await authStore.signIn(values)
      notify.success(m.auth_welcome_back({ name: user.name }))
      const redirect = resolveSafeRedirect(route.query.redirect, '/')
      await router.replace(redirect)
    } catch (error) {
      if (isApiError(error) || error instanceof Error) {
        throw error
      }
      throw new Error(m.auth_login_failed(), { cause: error })
    }
  },
})

const cardEl = useTemplateRef<HTMLDivElement>('cardEl')
const [, animateCard] = useAnimate()
const prefersReducedMotion = useReducedMotion()

watch(
  () => formContext.submitError.value,
  (error) => {
    if (!error || prefersReducedMotion.value || !cardEl.value) return
    void animateCard(cardEl.value, { x: [0, -9, 9, -6, 6, -3, 0] }, { duration: 0.45 })
  },
)

const schema = computed<FormSchemaInput<LoginFormValues>[]>(() => [
  TextInput.make<LoginFormValues>('email')
    .email()
    .autocomplete('email')
    .label(() => m.auth_email())
    .placeholder(() => m.auth_email_placeholder())
    .required(),
  TextInput.make<LoginFormValues>('password')
    .password()
    .autocomplete('current-password')
    .label(() => m.auth_password())
    .placeholder('••••••')
    .required(),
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
  <div ref="cardEl">
    <motion.div
      :initial="{ opacity: 0, y: 18, scale: 0.985 }"
      :animate="{ opacity: 1, y: 0, scale: 1 }"
      :transition="{ type: 'spring', stiffness: 300, damping: 28, mass: 0.9 }"
    >
      <Card>
        <CardHeader>
          <CardTitle class="text-xl">{{ m.auth_title() }}</CardTitle>
          <CardDescription>{{ m.auth_description() }}</CardDescription>
        </CardHeader>

        <CardContent>
          <motion.div
            :initial="{ opacity: 0, y: 8 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.4, delay: 0.12, ease: EASE_OUT }"
          >
            <SchemaForm :schema="schema" :context="formContext">
              <template #footer="{ isSubmitting }">
                <motion.div
                  class="w-full"
                  :while-press="{ scale: 0.98 }"
                  :transition="{ type: 'spring', stiffness: 520, damping: 34 }"
                >
                  <Button type="submit" class="w-full" :disabled="isSubmitting">
                    <Spinner v-if="isSubmitting" data-icon="inline-start" />
                    {{ m.auth_submit() }}
                  </Button>
                </motion.div>
              </template>
            </SchemaForm>
          </motion.div>
        </CardContent>

        <motion.div
          :initial="{ opacity: 0, y: 8 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.4, delay: 0.2, ease: EASE_OUT }"
        >
          <CardFooter class="flex flex-col items-stretch gap-3">
            <p class="text-xs font-medium text-muted-foreground">
              {{ m.auth_demo_section() }}
            </p>
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button type="button" variant="outline" size="sm" @click="fillDemo('admin')">
                <ShieldCheck data-icon="inline-start" />
                {{ m.auth_demo_admin() }}
              </Button>
              <Button type="button" variant="outline" size="sm" @click="fillDemo('viewer')">
                <UserCheck data-icon="inline-start" />
                {{ m.auth_demo_viewer() }}
              </Button>
            </div>
          </CardFooter>
        </motion.div>
      </Card>
    </motion.div>
  </div>
</template>
