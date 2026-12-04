<script setup lang="ts" generic="TContext = void">
import { computed } from 'vue'
import { MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { resolveActionValue, type Action } from './builders'
import ActionButton from './ActionButton.vue'
import ActionDropdownItems, { type ResolvedDropdownActionItem } from './ActionDropdownItems.vue'
import ActionModalHost from './ActionModalHost.vue'
import { useScopedActionRunner } from './context'
import type { ActionConfig } from './types'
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

const visibleEntries = computed(() => {
  const ctx = context as TContext
  return actions
    .map((action) => ({ action, cfg: action.toConfig() }))
    .filter(({ cfg }) => resolveActionValue(cfg.visible, ctx) ?? true)
})

const inlineEntries = computed(() => visibleEntries.value.filter(({ cfg }) => !cfg.grouped))

function toDropdownItem(action: Action<TContext>, cfg: ActionConfig<TContext>): ResolvedDropdownActionItem<TContext> {
  const ctx = context as TContext
  return {
    action,
    key: cfg.key,
    label: resolveActionValue(cfg.label, ctx) ?? '',
    icon: resolveActionValue(cfg.resolveIcon, ctx) ?? cfg.icon,
    to: resolveActionValue(cfg.to, ctx),
    disabled: Boolean(resolveActionValue(cfg.disabled, ctx)) || activeRunner.pendingKey.value === cfg.key,
  }
}

const groupedRegular = computed(() =>
  visibleEntries.value
    .filter(({ cfg }) => Boolean(cfg.grouped) && cfg.variant !== 'destructive')
    .map(({ action, cfg }) => toDropdownItem(action, cfg)),
)
const groupedDestructive = computed(() =>
  visibleEntries.value
    .filter(({ cfg }) => Boolean(cfg.grouped) && cfg.variant === 'destructive')
    .map(({ action, cfg }) => toDropdownItem(action, cfg)),
)
const hasDropdown = computed(() => groupedRegular.value.length > 0 || groupedDestructive.value.length > 0)
</script>

<template>
  <div v-if="visibleEntries.length > 0" class="flex flex-wrap items-center gap-2">
    <ActionButton
      v-for="{ action, cfg } in inlineEntries"
      :key="cfg.key"
      :action="action"
      :context="context"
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
          @trigger="(act) => void activeRunner.triggerSafe(act, context as TContext)"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <ActionModalHost v-if="ownsHost" :runner="activeRunner" />
</template>
