<script setup lang="ts" generic="TContext = void">
import { computed, type Component } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import ActionButton from './ActionButton.vue'
import ActionModalHost from './ActionModalHost.vue'
import { resolveActionValue } from './defineAction'
import type { ActionConfig } from './types'
import { useActionRunner, type ActionRunner } from './useActionRunner'

interface ResolvedDropdownAction<T> {
  action: ActionConfig<T>
  label: string
  icon?: Component
  to?: string
  disabled: boolean
}

const props = withDefaults(
  defineProps<{
    actions: readonly ActionConfig<TContext>[]
    context?: TContext
    runner?: ActionRunner<TContext>
    dropdownLabel?: string
  }>(),
  {
    context: undefined,
    runner: undefined,
    dropdownLabel: undefined,
  },
)

const { t } = useI18n()
const [DefineDropdownItems, ReuseDropdownItems] = createReusableTemplate<{
  items: ResolvedDropdownAction<TContext>[]
  destructive?: boolean
}>()

const internalRunner = props.runner ? null : useActionRunner<TContext>()
const activeRunner = props.runner ?? internalRunner!

const ctx = computed(() => props.context as TContext)
const visibleActions = computed(() =>
  props.actions.filter((act) => resolveActionValue(act.visible, ctx.value) ?? true),
)
const inlineActions = computed(() => visibleActions.value.filter((act) => !act.grouped))

function resolveDropdownItems(actions: readonly ActionConfig<TContext>[]) {
  return actions.map((action) => ({
    action,
    label: resolveActionValue(action.label, ctx.value) ?? '',
    icon: resolveActionValue(action.resolveIcon, ctx.value) ?? action.icon,
    to: resolveActionValue(action.to, ctx.value),
    disabled:
      Boolean(resolveActionValue(action.disabled, ctx.value)) ||
      activeRunner.pendingKey.value === action.key,
  }))
}

const groupedRegular = computed(() =>
  resolveDropdownItems(
    visibleActions.value.filter((act) => Boolean(act.grouped) && act.variant !== 'destructive'),
  ),
)
const groupedDestructive = computed(() =>
  resolveDropdownItems(
    visibleActions.value.filter((act) => Boolean(act.grouped) && act.variant === 'destructive'),
  ),
)
const hasDropdown = computed(
  () => groupedRegular.value.length > 0 || groupedDestructive.value.length > 0,
)

async function handleDropdownTrigger(action: ActionConfig<TContext>) {
  try {
    await activeRunner.trigger(action, ctx.value)
  } catch {
    // Error presentation belongs to the action handler / mutation error pipeline
  }
}
</script>

<template>
  <DefineDropdownItems v-slot="{ items, destructive }">
    <template v-for="item in items" :key="item.action.key">
      <DropdownMenuItem
        v-if="item.to && !item.disabled"
        as-child
        :variant="destructive ? 'destructive' : undefined"
      >
        <RouterLink :to="item.to" class="flex w-full items-center gap-2">
          <component :is="item.icon" v-if="item.icon" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuItem
        v-else
        :variant="destructive ? 'destructive' : undefined"
        :disabled="item.disabled"
        @click="handleDropdownTrigger(item.action)"
      >
        <component :is="item.icon" v-if="item.icon" />
        <span>{{ item.label }}</span>
      </DropdownMenuItem>
    </template>
  </DefineDropdownItems>

  <div v-if="visibleActions.length > 0" class="flex flex-wrap items-center gap-2">
    <ActionButton
      v-for="act in inlineActions"
      :key="act.key"
      :action="act"
      :context="ctx"
      :runner="activeRunner"
    />

    <DropdownMenu v-if="hasDropdown">
      <DropdownMenuTrigger as-child>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          :aria-label="dropdownLabel || t('table.moreActions')"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-44">
        <DropdownMenuGroup v-if="groupedRegular.length > 0">
          <ReuseDropdownItems :items="groupedRegular" />
        </DropdownMenuGroup>

        <DropdownMenuSeparator v-if="groupedRegular.length > 0 && groupedDestructive.length > 0" />

        <DropdownMenuGroup v-if="groupedDestructive.length > 0">
          <ReuseDropdownItems :items="groupedDestructive" destructive />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <ActionModalHost v-if="internalRunner" :runner="internalRunner" />
</template>
