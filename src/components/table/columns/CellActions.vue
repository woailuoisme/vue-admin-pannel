<script setup lang="ts">
import { computed, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  ActionModalHost,
  resolveActionValue,
  useScopedActionRunner,
  type Action,
} from '@/components/action'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'

type ActionRow = Record<string, unknown>

const { row, actions } = defineProps<{
  row: ActionRow
  actions: readonly Action<ActionRow>[]
}>()

const { t } = useI18n()
const { runner: actionRunner, ownsHost: ownsActionHost } = useScopedActionRunner<ActionRow>()

interface ResolvedAction {
  action: Action<ActionRow>
  key: string
  label: string
  icon?: Component
  to?: string
  disabled: boolean
  pending: boolean
  variant: 'default' | 'destructive'
}

function mapAction(action: Action<ActionRow>): ResolvedAction {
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

const visibleActions = computed(() =>
  actions.filter((act) => resolveActionValue(act.toConfig().visible, row) ?? true),
)
const inlineActions = computed(() =>
  visibleActions.value.filter((act) => !act.toConfig().grouped).map(mapAction),
)
const groupedActions = computed(() =>
  visibleActions.value.filter((act) => Boolean(act.toConfig().grouped)).map(mapAction),
)
const regularGrouped = computed(() =>
  groupedActions.value.filter((act) => act.variant !== 'destructive'),
)
const destructiveGrouped = computed(() =>
  groupedActions.value.filter((act) => act.variant === 'destructive'),
)

async function handleActionTrigger(action: Action<ActionRow>) {
  try {
    await actionRunner.trigger(action, row)
  } catch {
    // Error presentation belongs to the action handler / mutation error pipeline
  }
}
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
        :class="
          act.variant === 'destructive' ? 'text-destructive hover:text-destructive' : undefined
        "
        @click.stop="handleActionTrigger(act.action)"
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
          <DropdownMenuGroup v-if="regularGrouped.length > 0">
            <template v-for="act in regularGrouped" :key="act.key">
              <DropdownMenuItem v-if="act.to && !act.disabled" as-child>
                <RouterLink :to="act.to" class="flex w-full items-center gap-2">
                  <component :is="act.icon" v-if="act.icon" />
                  <span>{{ act.label }}</span>
                </RouterLink>
              </DropdownMenuItem>
              <DropdownMenuItem
                v-else
                :disabled="act.disabled"
                @click="handleActionTrigger(act.action)"
              >
                <component :is="act.icon" v-if="act.icon" />
                <span>{{ act.label }}</span>
              </DropdownMenuItem>
            </template>
          </DropdownMenuGroup>

          <DropdownMenuSeparator
            v-if="regularGrouped.length > 0 && destructiveGrouped.length > 0"
          />

          <DropdownMenuGroup v-if="destructiveGrouped.length > 0">
            <template v-for="act in destructiveGrouped" :key="act.key">
              <DropdownMenuItem v-if="act.to && !act.disabled" as-child variant="destructive">
                <RouterLink :to="act.to" class="flex w-full items-center gap-2">
                  <component :is="act.icon" v-if="act.icon" />
                  <span>{{ act.label }}</span>
                </RouterLink>
              </DropdownMenuItem>
              <DropdownMenuItem
                v-else
                :disabled="act.disabled"
                variant="destructive"
                @click="handleActionTrigger(act.action)"
              >
                <component :is="act.icon" v-if="act.icon" />
                <span>{{ act.label }}</span>
              </DropdownMenuItem>
            </template>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <ActionModalHost v-if="ownsActionHost" :runner="actionRunner" />
  </div>
</template>
