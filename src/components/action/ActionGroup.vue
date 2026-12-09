<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { MoreHorizontal } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { resolveActionValue } from './factories'
import ActionButton from './ActionButton.vue'
import ActionDropdownItems, { type ResolvedDropdownActionItem } from './ActionDropdownItems.vue'
import ActionModalHost from './ActionModalHost.vue'
import { useScopedActionRunner } from './context'
import type { ActionDef } from './types'
import type { ActionRunner } from './useActionRunner'
import { m } from '@/paraglide/messages'

const {
  actions,
  context = undefined,
  runner = undefined,
  dropdownLabel = undefined,
} = defineProps<{
  actions: readonly ActionDef<TContext>[]
  context?: TContext
  runner?: ActionRunner<TContext>
  dropdownLabel?: string
}>()

const { runner: activeRunner, ownsHost } = useScopedActionRunner<TContext>(runner)

const visibleActions = computed(() => {
  const ctx = context as TContext
  return actions.filter((action) => resolveActionValue(action.visible, ctx) ?? true)
})

const inlineActions = computed(() => visibleActions.value.filter((action) => !action.grouped))

function toDropdownItem(action: ActionDef<TContext>): ResolvedDropdownActionItem<TContext> {
  const ctx = context as TContext
  return {
    action,
    key: action.key,
    label: resolveActionValue(action.label, ctx) ?? '',
    icon: resolveActionValue(action.resolveIcon, ctx) ?? action.icon,
    badge: resolveActionValue(action.badge, ctx),
    to: resolveActionValue(action.to, ctx),
    requiresConfirmation: Boolean(resolveActionValue(action.requiresConfirmation, ctx)),
    disabled: Boolean(resolveActionValue(action.disabled, ctx)) || activeRunner.pendingKey.value === action.key,
  }
}

const groupedRegular = computed(() =>
  visibleActions.value
    .filter((action) => Boolean(action.grouped) && action.variant !== 'destructive')
    .map(toDropdownItem),
)
const groupedDestructive = computed(() =>
  visibleActions.value
    .filter((action) => Boolean(action.grouped) && action.variant === 'destructive')
    .map(toDropdownItem),
)
const hasDropdown = computed(() => groupedRegular.value.length > 0 || groupedDestructive.value.length > 0)
</script>

<template>
  <div v-if="visibleActions.length > 0" class="flex flex-wrap items-center gap-2">
    <ActionButton
      v-for="action in inlineActions"
      :key="action.key"
      :action="action"
      :context="context"
      :runner="activeRunner"
    />

    <DropdownMenu v-if="hasDropdown">
      <DropdownMenuTrigger as-child>
        <Button type="button" variant="outline" size="icon-sm" :aria-label="dropdownLabel || m.table_more_actions()">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-44">
        <ActionDropdownItems
          :regular-items="groupedRegular"
          :destructive-items="groupedDestructive"
          @trigger="(act) => void activeRunner.triggerSafe(act, context as TContext)"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <ActionModalHost v-if="ownsHost" :runner="activeRunner" />
</template>
