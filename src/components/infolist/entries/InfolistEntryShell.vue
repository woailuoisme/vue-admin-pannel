<script setup lang="ts">
import { computed } from 'vue'
import {
  ActionModalHost,
  resolveActionValue,
  useActionRunner,
  type Action,
} from '@/components/action'
import { CopyButton } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { RouterLink } from 'vue-router'
import { cn } from 'cn'

const {
  label = undefined,
  hint = undefined,
  description = undefined,
  prefix = undefined,
  suffix = undefined,
  tooltip = undefined,
  copyable = false,
  copyValue = undefined,
  align = 'start',
  hideLabel = false,
  action = undefined,
  record = undefined,
} = defineProps<{
  label?: string
  hint?: string
  description?: string
  prefix?: string
  suffix?: string
  tooltip?: string
  copyable?: boolean | 'hover'
  copyValue?: string
  align?: 'start' | 'center' | 'end'
  hideLabel?: boolean
  action?: Action<Record<string, unknown>>
  record?: Record<string, unknown>
}>()

const actionRunner = useActionRunner<Record<string, unknown>>()

const alignClass = computed(() =>
  align === 'end'
    ? 'items-end text-right'
    : align === 'center'
      ? 'items-center text-center'
      : 'items-start text-left',
)

const copyMode = computed(() => (copyable === 'hover' ? 'hover' : 'always'))
const showCopyButton = computed(() => Boolean(copyable && copyValue))

const resolvedAction = computed(() => {
  if (!action || !record) return null
  const cfg = action.toConfig()
  const visible = resolveActionValue(cfg.visible, record) ?? true
  if (!visible) return null
  return {
    raw: action,
    label: resolveActionValue(cfg.label, record) ?? '',
    icon: resolveActionValue(cfg.resolveIcon, record) ?? cfg.icon,
    to: resolveActionValue(cfg.to, record),
    disabled:
      Boolean(resolveActionValue(cfg.disabled, record)) ||
      actionRunner.pendingKey.value === cfg.key,
    variant: cfg.variant ?? 'ghost',
  }
})

async function triggerEntryAction() {
  if (!resolvedAction.value || !record) return
  try {
    await actionRunner.trigger(resolvedAction.value.raw, record)
  } catch {
    // Error presentation belongs to the action handler / mutation pipeline
  }
}
</script>

<template>
  <div :class="cn('flex min-w-0 flex-col gap-1', alignClass)">
    <div v-if="!hideLabel && (label || hint)" class="flex items-center gap-2">
      <span class="text-xs font-medium text-muted-foreground">{{ label }}</span>
      <span v-if="hint" class="text-xs text-muted-foreground/80">{{ hint }}</span>
    </div>

    <div class="group/entry inline-flex max-w-full items-center gap-1.5 text-sm text-foreground">
      <SafeTooltip :content="tooltip">
        <span class="inline-flex max-w-full items-baseline gap-1">
          <span v-if="prefix" class="text-xs text-muted-foreground">{{ prefix }}</span>
          <slot />
          <span v-if="suffix" class="text-xs text-muted-foreground">{{ suffix }}</span>
        </span>
      </SafeTooltip>

      <CopyButton v-if="showCopyButton && copyValue" :text="copyValue" :mode="copyMode" />

      <template v-if="resolvedAction">
        <Button
          v-if="resolvedAction.to && !resolvedAction.disabled"
          :variant="resolvedAction.variant"
          size="xs"
          as-child
        >
          <RouterLink :to="resolvedAction.to">
            <component
              :is="resolvedAction.icon"
              v-if="resolvedAction.icon"
              data-icon="inline-start"
            />
            <span>{{ resolvedAction.label }}</span>
          </RouterLink>
        </Button>
        <Button
          v-else
          type="button"
          :variant="resolvedAction.variant"
          size="xs"
          :disabled="resolvedAction.disabled"
          @click="triggerEntryAction"
        >
          <component
            :is="resolvedAction.icon"
            v-if="resolvedAction.icon"
            data-icon="inline-start"
          />
          <span>{{ resolvedAction.label }}</span>
        </Button>
      </template>
    </div>

    <span v-if="description" class="text-xs text-muted-foreground">{{ description }}</span>

    <ActionModalHost v-if="resolvedAction" :runner="actionRunner" />
  </div>
</template>
