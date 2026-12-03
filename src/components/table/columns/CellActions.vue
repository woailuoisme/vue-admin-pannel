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

type ActionRow = Record<string, unknown>

const { row, actions } = defineProps<{
  row: ActionRow
  actions: readonly Action<ActionRow>[]
}>()

const { t } = useI18n()
const { runner: actionRunner, ownsHost: ownsActionHost } = useScopedActionRunner<ActionRow>()

interface ResolvedCellAction extends ResolvedDropdownActionItem<ActionRow> {
  pending: boolean
}

function mapAction(action: Action<ActionRow>): ResolvedCellAction {
  const cfg = action.toConfig()
  const isPending = actionRunner.pendingKey.value === cfg.key
  return {
    action,
    key: cfg.key,
    label: resolveActionValue(cfg.label, row) ?? '',
    icon: resolveActionValue(cfg.resolveIcon, row) ?? cfg.icon,
    to: resolveActionValue(cfg.to, row),
    disabled: Boolean(resolveActionValue(cfg.disabled, row)) || isPending,
    pending: isPending,
    variant: cfg.variant === 'destructive' ? 'destructive' : 'default',
  }
}

const visibleActions = computed(() => actions.filter((act) => resolveActionValue(act.toConfig().visible, row) ?? true))
const inlineActions = computed(() => visibleActions.value.filter((act) => !act.toConfig().grouped).map(mapAction))
const groupedActions = computed(() =>
  visibleActions.value.filter((act) => Boolean(act.toConfig().grouped)).map(mapAction),
)
const regularGrouped = computed(() => groupedActions.value.filter((act) => act.variant !== 'destructive'))
const destructiveGrouped = computed(() => groupedActions.value.filter((act) => act.variant === 'destructive'))
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <SafeTooltip v-for="act in inlineActions" :key="act.key" :content="act.label">
      <Button
        v-if="act.to"
        variant="ghost"
        size="icon-sm"
        :disabled="act.disabled"
        :as-child="!act.disabled"
        :aria-label="act.disabled ? act.label : undefined"
      >
        <component :is="act.icon" v-if="act.disabled && act.icon" />
        <RouterLink v-else :to="act.to" :aria-label="act.label" @click.stop>
          <component :is="act.icon" v-if="act.icon" />
        </RouterLink>
      </Button>

      <Button
        v-else
        type="button"
        variant="ghost"
        size="icon-sm"
        :disabled="act.disabled"
        :aria-label="act.label"
        :class="act.variant === 'destructive' ? 'text-destructive hover:text-destructive' : undefined"
        @click.stop="void actionRunner.triggerSafe(act.action, row)"
      >
        <Spinner v-if="act.pending" />
        <component :is="act.icon" v-else-if="act.icon" />
      </Button>
    </SafeTooltip>

    <div v-if="groupedActions.length > 0" class="inline-flex" @click.stop>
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
