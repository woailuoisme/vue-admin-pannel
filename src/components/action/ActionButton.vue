<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { RouterLink } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import ActionModalHost from './ActionModalHost.vue'
import { resolveActionValue } from './defineAction'
import type { ActionConfig } from './types'
import { useActionRunner, type ActionRunner } from './useActionRunner'

const props = defineProps<{
  action: ActionConfig<TContext>
  context?: TContext
  runner?: ActionRunner<TContext>
}>()

const [DefineTrigger, ReuseTrigger] = createReusableTemplate()

const internalRunner = props.runner ? null : useActionRunner<TContext>()
const activeRunner = props.runner ?? internalRunner!

const ctx = computed(() => props.context as TContext)
const isVisible = computed(() => resolveActionValue(props.action.visible, ctx.value) ?? true)
const isDisabled = computed(
  () =>
    Boolean(resolveActionValue(props.action.disabled, ctx.value)) ||
    activeRunner.pendingKey.value === props.action.key,
)
const isPending = computed(() => activeRunner.pendingKey.value === props.action.key)
const labelText = computed(() => resolveActionValue(props.action.label, ctx.value) ?? '')
const tooltipText = computed(() => resolveActionValue(props.action.tooltip, ctx.value))
const badgeText = computed(() => resolveActionValue(props.action.badge, ctx.value))
const iconComp = computed(
  () => resolveActionValue(props.action.resolveIcon, ctx.value) ?? props.action.icon,
)
const routeTarget = computed(() => resolveActionValue(props.action.to, ctx.value))

async function handleTrigger() {
  try {
    await activeRunner.trigger(props.action, ctx.value)
  } catch {
    // Error presentation belongs to the action handler / mutation error pipeline
  }
}
</script>

<template>
  <template v-if="isVisible">
    <DefineTrigger>
      <Button
        v-if="routeTarget && !isDisabled"
        :variant="action.variant ?? 'default'"
        :size="action.size ?? 'default'"
        as-child
      >
        <RouterLink :to="routeTarget">
          <component :is="iconComp" v-if="iconComp" data-icon="inline-start" />
          <span>{{ labelText }}</span>
          <Badge v-if="badgeText" variant="secondary">{{ badgeText }}</Badge>
        </RouterLink>
      </Button>
      <Button
        v-else
        type="button"
        :variant="action.variant ?? 'default'"
        :size="action.size ?? 'default'"
        :disabled="isDisabled"
        @click="handleTrigger"
      >
        <Spinner v-if="isPending" data-icon="inline-start" />
        <component :is="iconComp" v-else-if="iconComp" data-icon="inline-start" />
        <span>{{ labelText }}</span>
        <Badge v-if="badgeText" variant="secondary">{{ badgeText }}</Badge>
      </Button>
    </DefineTrigger>

    <TooltipProvider v-if="tooltipText" :delay-duration="250">
      <Tooltip>
        <TooltipTrigger as-child>
          <ReuseTrigger />
        </TooltipTrigger>
        <TooltipContent>{{ tooltipText }}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
    <ReuseTrigger v-else />
  </template>

  <ActionModalHost v-if="internalRunner" :runner="internalRunner" />
</template>
