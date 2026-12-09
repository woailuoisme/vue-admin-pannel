<script setup lang="ts" generic="TData extends object = Record<string, unknown>">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { MoreHorizontal } from '@lucide/vue'
import {
  ActionDropdownItems,
  ActionModalHost,
  resolveActionValue,
  useScopedActionRunner,
  type ActionDef,
  type ResolvedDropdownActionItem,
} from '@/components/action'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import { m } from '@/paraglide/messages'

const { row, actions } = defineProps<{
  row: TData
  actions: readonly ActionDef<TData>[]
}>()

const { runner: actionRunner, ownsHost: ownsActionHost } = useScopedActionRunner<TData>()

interface ResolvedCellAction extends ResolvedDropdownActionItem<TData> {
  pending: boolean
  variant: 'default' | 'destructive'
}

const partitionedActions = computed(() => {
  const inline: ResolvedCellAction[] = []
  const regularGrouped: ResolvedCellAction[] = []
  const destructiveGrouped: ResolvedCellAction[] = []

  for (const act of actions) {
    if (!(resolveActionValue(act.visible, row) ?? true)) continue
    const isPending = actionRunner.pendingKey.value === act.key
    const item: ResolvedCellAction = {
      action: act,
      key: act.key,
      label: resolveActionValue(act.label, row) ?? '',
      icon: resolveActionValue(act.resolveIcon, row) ?? act.icon,
      to: resolveActionValue(act.to, row),
      disabled: Boolean(resolveActionValue(act.disabled, row)) || isPending,
      pending: isPending,
      variant: act.variant === 'destructive' ? 'destructive' : 'default',
    }
    if (!act.grouped) {
      inline.push(item)
    } else if (item.variant === 'destructive') {
      destructiveGrouped.push(item)
    } else {
      regularGrouped.push(item)
    }
  }

  return { inline, regularGrouped, destructiveGrouped }
})

const hasGroupedActions = computed(
  () => partitionedActions.value.regularGrouped.length > 0 || partitionedActions.value.destructiveGrouped.length > 0,
)
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <SafeTooltip v-for="act in partitionedActions.inline" :key="act.key" :content="act.label">
      <Button v-if="act.to && !act.disabled" variant="ghost" size="icon-sm" as-child>
        <RouterLink :to="act.to" :aria-label="act.label" @click.stop>
          <component :is="act.icon" v-if="act.icon" />
        </RouterLink>
      </Button>

      <Button v-else-if="act.to" type="button" variant="ghost" size="icon-sm" disabled :aria-label="act.label">
        <Spinner v-if="act.pending" />
        <component :is="act.icon" v-else-if="act.icon" />
      </Button>

      <Button
        v-else
        type="button"
        variant="ghost"
        size="icon-sm"
        :disabled="act.disabled"
        :aria-label="act.label"
        :class="cn(act.variant === 'destructive' && 'text-destructive hover:text-destructive')"
        @click.stop="void actionRunner.triggerSafe(act.action, row)"
      >
        <Spinner v-if="act.pending" />
        <component :is="act.icon" v-else-if="act.icon" />
      </Button>
    </SafeTooltip>

    <div v-if="hasGroupedActions" class="inline-flex" @click.stop>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="ghost" size="icon-sm" :aria-label="m.table_more_actions()">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <ActionDropdownItems
            :regular-items="partitionedActions.regularGrouped"
            :destructive-items="partitionedActions.destructiveGrouped"
            @trigger="(act) => void actionRunner.triggerSafe(act, row)"
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <ActionModalHost v-if="ownsActionHost" :runner="actionRunner" />
  </div>
</template>
