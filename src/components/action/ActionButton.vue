<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { RouterLink } from 'vue-router'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { resolveActionValue } from './factories'
import ActionModalHost from './ActionModalHost.vue'
import { useScopedActionRunner } from './context'
import type { ActionDef } from './types'
import type { ActionRunner } from './useActionRunner'

const {
  action,
  context = undefined,
  runner = undefined,
  defaultVariant = 'default',
  defaultSize = 'default',
} = defineProps<{
  action: ActionDef<TContext>
  context?: TContext
  runner?: ActionRunner<TContext>
  defaultVariant?: ButtonVariants['variant']
  defaultSize?: ButtonVariants['size']
}>()

const { runner: activeRunner, ownsHost } = useScopedActionRunner<TContext>(runner)
const [DefineButtonContent, ReuseButtonContent] = createReusableTemplate()

const isVisible = computed(() => resolveActionValue(action.visible, context as TContext) ?? true)
const isPending = computed(() => activeRunner.pendingKey.value === action.key)
const isDisabled = computed(() => Boolean(resolveActionValue(action.disabled, context as TContext)) || isPending.value)
const labelText = computed(() => resolveActionValue(action.label, context as TContext) ?? '')
const tooltipText = computed(() => resolveActionValue(action.tooltip, context as TContext))
const badgeText = computed(() => resolveActionValue(action.badge, context as TContext))
const iconComp = computed(() => resolveActionValue(action.resolveIcon, context as TContext) ?? action.icon)
const routeTarget = computed(() => resolveActionValue(action.to, context as TContext))
const needsConfirmation = computed(() => Boolean(resolveActionValue(action.requiresConfirmation, context as TContext)))
const resolvedVariant = computed(() => action.variant ?? defaultVariant)
const resolvedSize = computed(() => action.size ?? defaultSize)

function handleTrigger() {
  void activeRunner.triggerSafe(action, context as TContext)
}
</script>

<template>
  <DefineButtonContent>
    <Spinner v-if="isPending" data-icon="inline-start" />
    <component :is="iconComp" v-else-if="iconComp" data-icon="inline-start" />
    <span>{{ labelText }}</span>
    <Badge v-if="badgeText" variant="secondary">{{ badgeText }}</Badge>
  </DefineButtonContent>

  <template v-if="isVisible">
    <SafeTooltip :content="tooltipText">
      <Button
        v-if="routeTarget && !isDisabled && !needsConfirmation"
        :variant="resolvedVariant"
        :size="resolvedSize"
        as-child
      >
        <RouterLink :to="routeTarget">
          <ReuseButtonContent />
        </RouterLink>
      </Button>
      <Button
        v-else
        type="button"
        :variant="resolvedVariant"
        :size="resolvedSize"
        :disabled="isDisabled"
        @click="handleTrigger"
      >
        <ReuseButtonContent />
      </Button>
    </SafeTooltip>
  </template>

  <ActionModalHost v-if="ownsHost" :runner="activeRunner" />
</template>
