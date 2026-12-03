<script setup lang="ts">
import { computed, type Component } from 'vue'
import { createReusableTemplate, useEventListener } from '@vueuse/core'
import { Download, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, resolveActionValue, useScopedActionRunner, type ActionConfig } from '@/components/action'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { hasOpenFloatingOverlay, isEditableElement } from '@/lib/dom'
import { useDataTableContext } from '../context'

interface ResolvedBulkAction {
  config: ActionConfig<readonly string[]>
  key: string
  label: string
  icon?: Component
  variant: ButtonVariants['variant']
  disabled: boolean
}

const ctx = useDataTableContext()
const { t } = useI18n()
const { runner: bulkRunner, ownsHost: ownsActionHost } = useScopedActionRunner<readonly string[]>()
const [DefineBulkActionButton, ReuseBulkActionButton] = createReusableTemplate<{
  action: ResolvedBulkAction
  variantOverride?: ButtonVariants['variant']
}>()

const selectedIds = computed(() => ctx.list.selectedIds.value)
const activeKey = computed(() => bulkRunner.pendingKey.value)
const isBusy = computed(() => Boolean(ctx.bulkPending?.() || activeKey.value))
const progress = computed(() => ctx.bulkProgress?.())

const resolvedActions = computed<ResolvedBulkAction[]>(() => {
  const ids = selectedIds.value
  return (ctx.bulkActions?.() ?? [])
    .filter((act) => resolveActionValue(act.toConfig().visible, ids) ?? true)
    .map((act) => {
      const cfg = act.toConfig()
      const variant = cfg.variant ?? 'outline'
      const label = resolveActionValue(cfg.label, ids) ?? cfg.key
      const needsConfirm =
        cfg.requiresConfirmation !== undefined
          ? resolveActionValue(cfg.requiresConfirmation, ids)
          : variant === 'destructive' && !cfg.modal
      return {
        config: {
          ...cfg,
          requiresConfirmation: needsConfirm,
          confirmTitle: cfg.confirmTitle ?? (() => t('table.bulk.confirmTitle')),
          confirmDescription:
            cfg.confirmDescription ??
            (() =>
              variant === 'destructive'
                ? t('table.bulk.confirmDestructive', { count: ids.length })
                : t('table.bulk.confirmDescription', {
                    count: ids.length,
                    action: label,
                  })),
          confirmLabel: cfg.confirmLabel ?? label,
        },
        key: cfg.key,
        label,
        icon: resolveActionValue(cfg.resolveIcon, ids) ?? cfg.icon,
        variant,
        disabled: Boolean(resolveActionValue(cfg.disabled, ids)),
      }
    })
})

const regularActions = computed(() => resolvedActions.value.filter((a) => a.variant !== 'destructive'))
const destructiveActions = computed(() => resolvedActions.value.filter((a) => a.variant === 'destructive'))
const canBulkExport = computed(() => ctx.canServerExport())
const visible = computed(
  () => selectedIds.value.length > 0 && (resolvedActions.value.length > 0 || canBulkExport.value),
)

function triggerAction(action: ResolvedBulkAction) {
  if (action.disabled || isBusy.value) return
  void bulkRunner.triggerSafe(action.config, selectedIds.value)
}

useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || !visible.value || isBusy.value) return
  if (hasOpenFloatingOverlay() || isEditableElement(document.activeElement)) return
  event.preventDefault()
  ctx.list.clearSelection()
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-3 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-3 opacity-0"
  >
    <div
      v-if="visible"
      data-slot="data-table-bulk-bar"
      class="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4 print:hidden"
    >
      <div
        role="region"
        :aria-label="t('table.selectedCount', { count: selectedIds.length })"
        class="pointer-events-auto mr-14 flex max-w-full flex-wrap items-center justify-between gap-3 rounded-xl border bg-popover/95 px-4 py-2.5 text-popover-foreground shadow-lg backdrop-blur-md md:mr-0"
      >
        <div class="flex items-center gap-3">
          <span class="text-sm font-medium tabular-nums">
            {{ t('table.selectedCount', { count: selectedIds.length }) }}
          </span>
          <span v-if="isBusy && progress && progress.total > 0" class="text-xs text-muted-foreground tabular-nums">
            {{ progress.settled }} / {{ progress.total }}
          </span>
          <Button variant="ghost" size="xs" :disabled="isBusy" @click="ctx.list.clearSelection()">
            <X data-icon="inline-start" />
            <span>{{ t('table.clearSelection') }}</span>
            <Kbd class="hidden sm:inline-flex">Esc</Kbd>
          </Button>
        </div>

        <DefineBulkActionButton v-slot="{ action, variantOverride }">
          <Button
            :variant="variantOverride ?? action.variant"
            size="sm"
            :disabled="isBusy || action.disabled"
            @click="triggerAction(action)"
          >
            <Spinner v-if="activeKey === action.key" data-icon="inline-start" />
            <component :is="action.icon" v-else-if="action.icon" data-icon="inline-start" />
            {{ action.label }}
          </Button>
        </DefineBulkActionButton>

        <div class="flex flex-wrap items-center gap-2">
          <Button
            v-if="canBulkExport"
            type="button"
            variant="outline"
            size="sm"
            :disabled="isBusy"
            @click="ctx.openExportDialog('selected')"
          >
            <Download data-icon="inline-start" />
            {{ t('actions.export') }}
          </Button>

          <ReuseBulkActionButton v-for="action in regularActions" :key="action.key" :action="action" />

          <Separator
            v-if="regularActions.length > 0 && destructiveActions.length > 0"
            orientation="vertical"
            class="h-5"
          />

          <ReuseBulkActionButton
            v-for="action in destructiveActions"
            :key="action.key"
            :action="action"
            variant-override="destructive"
          />
        </div>
      </div>
    </div>
  </Transition>

  <ActionModalHost v-if="ownsActionHost" :runner="bulkRunner" />
</template>
