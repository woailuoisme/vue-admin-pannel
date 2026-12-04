<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { RouterLink } from 'vue-router'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { resolveActionValue, type Action } from './builders'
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

const cfg = computed(() => action.toConfig())
const isVisible = computed(() => resolveActionValue(cfg.value.visible, context as TContext) ?? true)
const isPending = computed(() => activeRunner.pendingKey.value === cfg.value.key)
const isDisabled = computed(
  () => Boolean(resolveActionValue(cfg.value.disabled, context as TContext)) || isPending.value,
)
const labelText = computed(() => resolveActionValue(cfg.value.label, context as TContext) ?? '')
const tooltipText = computed(() => resolveActionValue(cfg.value.tooltip, context as TContext))
const badgeText = computed(() => resolveActionValue(cfg.value.badge, context as TContext))
const iconComp = computed(() => resolveActionValue(cfg.value.resolveIcon, context as TContext) ?? cfg.value.icon)
const routeTarget = computed(() => resolveActionValue(cfg.value.to, context as TContext))
const resolvedVariant = computed(() => cfg.value.variant ?? defaultVariant)
const resolvedSize = computed(() => cfg.value.size ?? defaultSize)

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
      <Button v-if="routeTarget && !isDisabled" :variant="resolvedVariant" :size="resolvedSize" as-child>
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
