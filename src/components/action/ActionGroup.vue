<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { resolveActionValue, type Action } from './Action'
import ActionButton from './ActionButton.vue'
import ActionDropdownItems, { type ResolvedDropdownActionItem } from './ActionDropdownItems.vue'
import ActionModalHost from './ActionModalHost.vue'
import { useScopedActionRunner } from './context'
import type { ActionRunner } from './useActionRunner'

const {
  actions,
  context = undefined,
  runner = undefined,
  dropdownLabel = undefined,
} = defineProps<{
  actions: readonly Action<TContext>[]
  context?: TContext
  runner?: ActionRunner<TContext>
  dropdownLabel?: string
}>()

const { t } = useI18n()
const { runner: activeRunner, ownsHost } = useScopedActionRunner<TContext>(runner)

const ctx = computed(() => context as TContext)
const visibleActions = computed(() =>
  actions.filter((act) => resolveActionValue(act.toConfig().visible, ctx.value) ?? true),
)
const inlineActions = computed(() => visibleActions.value.filter((act) => !act.toConfig().grouped))

function resolveDropdownItems(list: readonly Action<TContext>[]): ResolvedDropdownActionItem<TContext>[] {
  return list.map((action) => {
    const cfg = action.toConfig()
    return {
      action,
      key: cfg.key,
      label: resolveActionValue(cfg.label, ctx.value) ?? '',
      icon: resolveActionValue(cfg.resolveIcon, ctx.value) ?? cfg.icon,
      to: resolveActionValue(cfg.to, ctx.value),
      disabled: Boolean(resolveActionValue(cfg.disabled, ctx.value)) || activeRunner.pendingKey.value === cfg.key,
    }
  })
}

const groupedRegular = computed(() =>
  resolveDropdownItems(
    visibleActions.value.filter((act) => {
      const cfg = act.toConfig()
      return Boolean(cfg.grouped) && cfg.variant !== 'destructive'
    }),
  ),
)
const groupedDestructive = computed(() =>
  resolveDropdownItems(
    visibleActions.value.filter((act) => {
      const cfg = act.toConfig()
      return Boolean(cfg.grouped) && cfg.variant === 'destructive'
    }),
  ),
)
const hasDropdown = computed(() => groupedRegular.value.length > 0 || groupedDestructive.value.length > 0)
</script>

<template>
  <div v-if="visibleActions.length > 0" class="flex flex-wrap items-center gap-2">
    <ActionButton
      v-for="act in inlineActions"
      :key="act.toConfig().key"
      :action="act"
      :context="ctx"
      :runner="activeRunner"
    />

    <DropdownMenu v-if="hasDropdown">
      <DropdownMenuTrigger as-child>
        <Button type="button" variant="outline" size="icon-sm" :aria-label="dropdownLabel || t('table.moreActions')">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-44">
        <ActionDropdownItems
          :regular-items="groupedRegular"
          :destructive-items="groupedDestructive"
          @trigger="(act) => void activeRunner.triggerSafe(act, ctx)"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <ActionModalHost v-if="ownsHost" :runner="activeRunner" />
</template>
