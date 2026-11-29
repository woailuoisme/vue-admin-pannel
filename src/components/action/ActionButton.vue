<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { resolveActionValue, type Action } from './Action'
import ActionModalHost from './ActionModalHost.vue'
import { useActionRunner, type ActionRunner } from './useActionRunner'

const props = defineProps<{
  action: Action<TContext>
  context?: TContext
  runner?: ActionRunner<TContext>
}>()

const internalRunner = props.runner ? null : useActionRunner<TContext>()
const activeRunner = props.runner ?? internalRunner!

const ctx = computed(() => props.context as TContext)
const cfg = computed(() => props.action.toConfig())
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
    <SafeTooltip :content="tooltipText">
      <Button
        v-if="routeTarget && !isDisabled"
        :variant="cfg.variant ?? 'default'"
        :size="cfg.size ?? 'default'"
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
        :variant="cfg.variant ?? 'default'"
        :size="cfg.size ?? 'default'"
        :disabled="isDisabled"
        @click="handleTrigger"
      >
        <Spinner v-if="isPending" data-icon="inline-start" />
        <component :is="iconComp" v-else-if="iconComp" data-icon="inline-start" />
        <span>{{ labelText }}</span>
        <Badge v-if="badgeText" variant="secondary">{{ badgeText }}</Badge>
      </Button>
    </SafeTooltip>
  </template>

  <ActionModalHost v-if="internalRunner" :runner="internalRunner" />
</template>
