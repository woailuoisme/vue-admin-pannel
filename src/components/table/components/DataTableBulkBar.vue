<script setup lang="ts">
import { computed, shallowRef, type Component } from 'vue'
import { X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveActionValue } from '@/components/action'
import { ConfirmDialog } from '@/components/feedback'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { useDataTableContext } from '../context'
import type { BulkAction } from '../types'

interface ResolvedBulkAction {
  raw: BulkAction
  key: string
  label: string
  icon?: Component
  variant: ButtonVariants['variant']
  disabled: boolean
  requiresConfirm: boolean
  confirmTitle?: string
  confirmDescription?: string
  confirmLabel?: string
}

const ctx = useDataTableContext()
const { t } = useI18n()

const pendingAction = shallowRef<ResolvedBulkAction | null>(null)
const activeActionKey = shallowRef<string | null>(null)

const confirmOpen = computed({
  get: () => pendingAction.value !== null,
  set: (val: boolean) => {
    if (!val && !isBusy.value) {
      pendingAction.value = null
    }
  },
})

const selectedIds = computed(() => ctx.list.selectedIds.value)
const isBusy = computed(() => Boolean(ctx.bulkPending?.() || activeActionKey.value))
const progress = computed(() => ctx.bulkProgress?.())

const resolvedActions = computed<ResolvedBulkAction[]>(() => {
  const ids = selectedIds.value
  return (ctx.bulkActions?.() ?? [])
    .filter((act) => resolveActionValue(act.toConfig().visible, ids) ?? true)
    .map((act) => {
      const cfg = act.toConfig()
      const variant = cfg.variant ?? 'outline'
      const needsConfirm = resolveActionValue(cfg.requiresConfirmation, ids)
      return {
        raw: act,
        key: cfg.key,
        label: resolveActionValue(cfg.label, ids) ?? cfg.key,
        icon: resolveActionValue(cfg.resolveIcon, ids) ?? cfg.icon,
        variant,
        disabled: Boolean(resolveActionValue(cfg.disabled, ids)),
        requiresConfirm: needsConfirm ?? variant === 'destructive',
        confirmTitle: resolveActionValue(cfg.confirmTitle, ids),
        confirmDescription: resolveActionValue(cfg.confirmDescription, ids),
        confirmLabel: resolveActionValue(cfg.confirmLabel, ids),
      }
    })
})

const regularActions = computed(() =>
  resolvedActions.value.filter((a) => a.variant !== 'destructive'),
)
const destructiveActions = computed(() =>
  resolvedActions.value.filter((a) => a.variant === 'destructive'),
)
const visible = computed(() => selectedIds.value.length > 0 && resolvedActions.value.length > 0)

async function executeAction(action: ResolvedBulkAction) {
  const handler = action.raw.toConfig().handler
  if (!handler || activeActionKey.value) return
  activeActionKey.value = action.key
  try {
    await handler(selectedIds.value)
  } finally {
    activeActionKey.value = null
  }
}

async function triggerAction(action: ResolvedBulkAction) {
  if (action.disabled || isBusy.value) return
  if (action.requiresConfirm) {
    pendingAction.value = action
    return
  }
  await executeAction(action)
}

async function confirmAndRun() {
  if (!pendingAction.value || isBusy.value) return
  const action = pendingAction.value
  try {
    await executeAction(action)
  } finally {
    pendingAction.value = null
  }
}

const confirmDescriptionText = computed(() => {
  const act = pendingAction.value
  if (!act) return undefined
  if (act.confirmDescription) return act.confirmDescription
  return act.variant === 'destructive'
    ? t('table.bulk.confirmDestructive', { count: selectedIds.value.length })
    : t('table.bulk.confirmDescription', {
        count: selectedIds.value.length,
        action: act.label,
      })
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0 -translate-y-1"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-100 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 -translate-y-1"
  >
    <div
      v-if="visible"
      class="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/50 px-4 py-2.5"
    >
      <div class="flex items-center gap-3">
        <span class="text-sm font-medium tabular-nums">
          {{ t('table.selectedCount', { count: selectedIds.length }) }}
        </span>
        <span
          v-if="isBusy && progress && progress.total > 0"
          class="text-xs text-muted-foreground tabular-nums"
        >
          {{ progress.settled }} / {{ progress.total }}
        </span>
        <Button variant="ghost" size="xs" :disabled="isBusy" @click="ctx.list.clearSelection()">
          <X data-icon="inline-start" />
          {{ t('table.clearSelection') }}
        </Button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Button
          v-for="action in regularActions"
          :key="action.key"
          :variant="action.variant"
          size="sm"
          :disabled="isBusy || action.disabled"
          @click="triggerAction(action)"
        >
          <Spinner v-if="activeActionKey === action.key" data-icon="inline-start" />
          <component :is="action.icon" v-else-if="action.icon" data-icon="inline-start" />
          {{ action.label }}
        </Button>

        <Separator
          v-if="regularActions.length > 0 && destructiveActions.length > 0"
          orientation="vertical"
          class="h-5"
        />

        <Button
          v-for="action in destructiveActions"
          :key="action.key"
          variant="destructive"
          size="sm"
          :disabled="isBusy || action.disabled"
          @click="triggerAction(action)"
        >
          <Spinner v-if="activeActionKey === action.key" data-icon="inline-start" />
          <component :is="action.icon" v-else-if="action.icon" data-icon="inline-start" />
          {{ action.label }}
        </Button>
      </div>
    </div>
  </Transition>

  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="pendingAction?.confirmTitle || t('table.bulk.confirmTitle')"
    :description="confirmDescriptionText"
    :confirm-label="pendingAction?.confirmLabel || pendingAction?.label || t('actions.confirm')"
    :variant="pendingAction?.variant === 'destructive' ? 'destructive' : 'default'"
    :pending="isBusy"
    @confirm="confirmAndRun"
  />
</template>
