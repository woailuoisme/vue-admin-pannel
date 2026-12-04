<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  ActionDropdownItems,
  ActionModalHost,
  resolveActionValue,
  useScopedActionRunner,
  type Action,
  type ResolvedDropdownActionItem,
} from '@/components/action'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'

type ActionRow = Record<string, unknown>

const { row, actions } = defineProps<{
  row: ActionRow
  actions: readonly Action<ActionRow>[]
}>()

const { t } = useI18n()
const { runner: actionRunner, ownsHost: ownsActionHost } = useScopedActionRunner<ActionRow>()

interface ResolvedCellAction extends ResolvedDropdownActionItem<ActionRow> {
  pending: boolean
  variant: 'default' | 'destructive'
}

const partitionedActions = computed(() => {
  const inline: ResolvedCellAction[] = []
  const regularGrouped: ResolvedCellAction[] = []
  const destructiveGrouped: ResolvedCellAction[] = []

  for (const act of actions) {
    const cfg = act.toConfig()
    if (!(resolveActionValue(cfg.visible, row) ?? true)) continue
    const isPending = actionRunner.pendingKey.value === cfg.key
    const item: ResolvedCellAction = {
      action: act,
      key: cfg.key,
      label: resolveActionValue(cfg.label, row) ?? '',
      icon: resolveActionValue(cfg.resolveIcon, row) ?? cfg.icon,
      to: resolveActionValue(cfg.to, row),
      disabled: Boolean(resolveActionValue(cfg.disabled, row)) || isPending,
      pending: isPending,
      variant: cfg.variant === 'destructive' ? 'destructive' : 'default',
    }
    if (!cfg.grouped) {
      inline.push(item)
    } else if (item.variant === 'destructive') {
      destructiveGrouped.push(item)
    } else {
      regularGrouped.push(item)
    }
  }

  return { inline, regularGrouped, destructiveGrouped }
})

const inlineActions = computed(() => partitionedActions.value.inline)
const regularGrouped = computed(() => partitionedActions.value.regularGrouped)
const destructiveGrouped = computed(() => partitionedActions.value.destructiveGrouped)
const hasGroupedActions = computed(() => regularGrouped.value.length > 0 || destructiveGrouped.value.length > 0)
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <SafeTooltip v-for="act in inlineActions" :key="act.key" :content="act.label">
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
          <Button type="button" variant="ghost" size="icon-sm" :aria-label="t('table.moreActions')">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <ActionDropdownItems
            :regular-items="regularGrouped"
            :destructive-items="destructiveGrouped"
            @trigger="(act) => void actionRunner.triggerSafe(act, row)"
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <ActionModalHost v-if="ownsActionHost" :runner="actionRunner" />
  </div>
</template>
