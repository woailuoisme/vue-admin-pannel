<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { useDataTableContext } from '../context'
import type { TableBulkAction } from '../types'

const ctx = useDataTableContext()
const { t } = useI18n()

const pendingAction = shallowRef<TableBulkAction | null>(null)
const confirmOpen = computed({
  get: () => pendingAction.value !== null,
  set: (val: boolean) => {
    if (!val && !isBusy.value) {
      pendingAction.value = null
    }
  },
})

const selectedIds = computed(() => ctx.list.selectedIds.value)
const allActions = computed(() => ctx.bulkActions?.() ?? [])
const regularActions = computed(() => allActions.value.filter((a) => a.variant !== 'destructive'))
const destructiveActions = computed(() =>
  allActions.value.filter((a) => a.variant === 'destructive'),
)
const isBusy = computed(() => ctx.bulkPending?.() ?? false)
const progress = computed(() => ctx.bulkProgress?.())
const visible = computed(() => selectedIds.value.length > 0 && allActions.value.length > 0)

async function triggerAction(action: TableBulkAction) {
  if (action.requireConfirm || action.variant === 'destructive') {
    pendingAction.value = action
    return
  }
  await action.handler(selectedIds.value)
}

async function confirmAndRun() {
  if (!pendingAction.value || isBusy.value) return
  const action = pendingAction.value
  try {
    await action.handler(selectedIds.value)
  } finally {
    pendingAction.value = null
  }
}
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
          :variant="action.variant ?? 'outline'"
          size="sm"
          :disabled="isBusy"
          @click="triggerAction(action)"
        >
          <Spinner v-if="isBusy" data-icon="inline-start" />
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
          :disabled="isBusy"
          @click="triggerAction(action)"
        >
          <Spinner v-if="isBusy" data-icon="inline-start" />
          <component :is="action.icon" v-else-if="action.icon" data-icon="inline-start" />
          {{ action.label }}
        </Button>
      </div>
    </div>
  </Transition>

  <AlertDialog v-model:open="confirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ pendingAction?.confirmTitle || t('table.bulk.confirmTitle') }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{
            pendingAction?.confirmDescription ||
            (pendingAction?.variant === 'destructive'
              ? t('table.bulk.confirmDestructive', { count: selectedIds.length })
              : t('table.bulk.confirmDescription', {
                  count: selectedIds.length,
                  action: pendingAction?.label ?? '',
                }))
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="isBusy">{{ t('actions.cancel') }}</AlertDialogCancel>
        <AlertDialogAction
          :variant="pendingAction?.variant === 'destructive' ? 'destructive' : 'default'"
          :disabled="isBusy"
          @click.prevent="confirmAndRun"
        >
          <Spinner v-if="isBusy" data-icon="inline-start" />
          {{ pendingAction?.label || t('actions.confirm') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
