<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { RouterLink } from 'vue-router'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { resolveActionValue, type Action } from './Action'
import ActionModalHost from './ActionModalHost.vue'
import { useScopedActionRunner } from './context'
import type { ActionRunner } from './useActionRunner'

const {
  action,
  context = undefined,
  runner = undefined,
  defaultVariant = 'default',
  defaultSize = 'default',
} = defineProps<{
  action: Action<TContext>
  context?: TContext
  runner?: ActionRunner<TContext>
  defaultVariant?: ButtonVariants['variant']
  defaultSize?: ButtonVariants['size']
}>()

const { runner: activeRunner, ownsHost } = useScopedActionRunner<TContext>(runner)
const [DefineButtonContent, ReuseButtonContent] = createReusableTemplate()

const ctx = computed(() => context as TContext)
const cfg = computed(() => action.toConfig())
const isVisible = computed(() => resolveActionValue(cfg.value.visible, ctx.value) ?? true)
const isDisabled = computed(
  () =>
    Boolean(resolveActionValue(cfg.value.disabled, ctx.value)) ||
    activeRunner.pendingKey.value === cfg.value.key,
)
const isPending = computed(() => activeRunner.pendingKey.value === cfg.value.key)
const labelText = computed(() => resolveActionValue(cfg.value.label, ctx.value) ?? '')
const tooltipText = computed(() => resolveActionValue(cfg.value.tooltip, ctx.value))
const badgeText = computed(() => resolveActionValue(cfg.value.badge, ctx.value))
const iconComp = computed(
  () => resolveActionValue(cfg.value.resolveIcon, ctx.value) ?? cfg.value.icon,
)
const routeTarget = computed(() => resolveActionValue(cfg.value.to, ctx.value))
const resolvedVariant = computed(() => cfg.value.variant ?? defaultVariant)
const resolvedSize = computed(() => cfg.value.size ?? defaultSize)

async function handleTrigger() {
  try {
    await activeRunner.trigger(action, ctx.value)
  } catch {
    // Error presentation belongs to the action handler / mutation error pipeline
  }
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
        v-if="routeTarget && !isDisabled"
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
