<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { BellOff, Check, CheckCheck, Search, Trash2, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { NotificationItem, useNotificationCenter, type NotificationStatus } from '@/components/notification'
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
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type ReadFilter = 'all' | 'unread'
type StatusFilter = 'all' | NotificationStatus

const { t } = useI18n()
const {
  notifications,
  unreadCount,
  markAsRead,
  markManyAsRead,
  markAsUnread,
  markAllAsRead,
  remove,
  removeMany,
  clear,
} = useNotificationCenter()

const rawSearch = shallowRef('')
const debouncedSearch = shallowRef('')
const readFilter = shallowRef<ReadFilter>('all')
const statusFilter = shallowRef<StatusFilter>('all')
const selectedIds = shallowRef<Set<string>>(new Set())
const clearConfirmOpen = shallowRef(false)

const searchDebouncer = useDebouncer(
  (val: string) => {
    debouncedSearch.value = val.trim().toLowerCase()
  },
  { wait: 200 },
)

onScopeDispose(() => searchDebouncer.cancel())

const statusOptions = computed<readonly { value: StatusFilter; label: string }[]>(() => [
  { value: 'all', label: t('notificationsPage.statusAll') },
  { value: 'info', label: t('notificationsPage.statusInfo') },
  { value: 'success', label: t('notificationsPage.statusSuccess') },
  { value: 'warning', label: t('notificationsPage.statusWarning') },
  { value: 'danger', label: t('notificationsPage.statusDanger') },
])

const filteredItems = computed(() => {
  const keyword = debouncedSearch.value
  return notifications.value.filter((item) => {
    if (readFilter.value === 'unread' && item.readAt !== null) return false
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) return false
    if (keyword) {
      const hay = `${item.title}\n${item.body ?? ''}`.toLowerCase()
      if (!hay.includes(keyword)) return false
    }
    return true
  })
})

const hasActiveFilters = computed(
  () => debouncedSearch.value.length > 0 || readFilter.value !== 'all' || statusFilter.value !== 'all',
)

const selectedVisibleCount = computed(() => {
  if (selectedIds.value.size === 0) return 0
  let count = 0
  for (const item of filteredItems.value) {
    if (selectedIds.value.has(item.id)) count += 1
  }
  return count
})

const selectAllState = computed<boolean | 'indeterminate'>(() => {
  if (filteredItems.value.length === 0 || selectedVisibleCount.value === 0) return false
  if (selectedVisibleCount.value === filteredItems.value.length) return true
  return 'indeterminate'
})

watch(notifications, (list) => {
  if (selectedIds.value.size === 0) return
  const validIds = new Set(list.map((item) => item.id))
  const next = new Set<string>()
  let changed = false
  for (const id of selectedIds.value) {
    if (validIds.has(id)) {
      next.add(id)
    } else {
      changed = true
    }
  }
  if (changed) {
    selectedIds.value = next
  }
})

function onSearchInput(val: string | number) {
  const next = String(val)
  rawSearch.value = next
  searchDebouncer.maybeExecute(next)
}

function clearSearch() {
  searchDebouncer.cancel()
  rawSearch.value = ''
  debouncedSearch.value = ''
}

function onReadFilterChange(val: unknown) {
  if (val === 'all' || val === 'unread') {
    readFilter.value = val
  }
}

function onStatusFilterChange(val: unknown) {
  if (val === 'all' || val === 'info' || val === 'success' || val === 'warning' || val === 'danger') {
    statusFilter.value = val
  }
}

function toggleSelect(id: string, checked: boolean) {
  const next = new Set(selectedIds.value)
  if (checked) {
    next.add(id)
  } else {
    next.delete(id)
  }
  selectedIds.value = next
}

function toggleSelectAll(checked: boolean) {
  if (!checked) {
    selectedIds.value = new Set()
    return
  }
  selectedIds.value = new Set(filteredItems.value.map((item) => item.id))
}

watch(filteredItems, (visibleItems) => {
  if (selectedIds.value.size === 0) return
  const visibleSet = new Set(visibleItems.map((item) => item.id))
  const next = new Set<string>()
  for (const id of selectedIds.value) {
    if (visibleSet.has(id)) {
      next.add(id)
    }
  }
  if (next.size !== selectedIds.value.size) {
    selectedIds.value = next
  }
})

function handleBulkMarkRead() {
  if (selectedIds.value.size === 0) return
  markManyAsRead([...selectedIds.value])
  selectedIds.value = new Set()
}

function handleBulkDelete() {
  if (selectedIds.value.size === 0) return
  removeMany([...selectedIds.value])
  selectedIds.value = new Set()
}

function resetFilters() {
  clearSearch()
  readFilter.value = 'all'
  statusFilter.value = 'all'
}

function confirmClearAll() {
  clear()
  selectedIds.value = new Set()
  clearConfirmOpen.value = false
}
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-4 pt-6">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <InputGroup class="md:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            :model-value="rawSearch"
            :placeholder="t('notificationsPage.searchPlaceholder')"
            @update:model-value="onSearchInput"
          />
          <InputGroupAddon v-if="rawSearch" align="inline-end">
            <InputGroupButton size="icon-xs" :aria-label="t('notificationsPage.clearSearch')" @click="clearSearch">
              <X />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>

        <div class="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :model-value="readFilter"
            @update:model-value="onReadFilterChange"
          >
            <ToggleGroupItem value="all">
              {{ t('notificationsPage.filterAll') }}
            </ToggleGroupItem>
            <ToggleGroupItem value="unread">
              {{ t('notificationsPage.filterUnread') }}
              <span v-if="unreadCount > 0" class="text-xs text-muted-foreground"> ({{ unreadCount }}) </span>
            </ToggleGroupItem>
          </ToggleGroup>

          <Button type="button" variant="outline" size="sm" :disabled="unreadCount === 0" @click="markAllAsRead">
            <CheckCheck data-icon="inline-start" />
            {{ t('notification.markAllRead') }}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="notifications.length === 0"
            @click="clearConfirmOpen = true"
          >
            <Trash2 data-icon="inline-start" />
            {{ t('notification.clearAll') }}
          </Button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          :spacing="1"
          :model-value="statusFilter"
          class="flex-wrap"
          @update:model-value="onStatusFilterChange"
        >
          <ToggleGroupItem v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </ToggleGroupItem>
        </ToggleGroup>

        <div class="flex flex-wrap items-center gap-2">
          <label
            v-if="filteredItems.length > 0"
            class="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
          >
            <Checkbox
              :model-value="selectAllState"
              :aria-label="t('notificationsPage.selectAll')"
              @update:model-value="(val) => toggleSelectAll(Boolean(val))"
            />
            <span>{{ t('notificationsPage.selectAll') }}</span>
          </label>

          <template v-if="selectedIds.size > 0">
            <Separator orientation="vertical" class="h-4" />
            <span class="text-xs font-medium text-muted-foreground">
              {{ t('notificationsPage.selectedCount', { count: selectedIds.size }) }}
            </span>
            <Button type="button" variant="outline" size="sm" @click="handleBulkMarkRead">
              <Check data-icon="inline-start" />
              {{ t('notificationsPage.bulkMarkRead') }}
            </Button>
            <Button type="button" variant="destructive" size="sm" @click="handleBulkDelete">
              <Trash2 data-icon="inline-start" />
              {{ t('notificationsPage.bulkDelete') }}
            </Button>
            <Button type="button" variant="ghost" size="sm" @click="selectedIds = new Set()">
              {{ t('notificationsPage.clearSelection') }}
            </Button>
          </template>
        </div>
      </div>

      <Separator />

      <div v-if="filteredItems.length > 0" class="flex flex-col gap-2.5">
        <NotificationItem
          v-for="item in filteredItems"
          :key="item.id"
          :item="item"
          @read="markAsRead"
          @unread="markAsUnread"
          @remove="remove"
        >
          <template #leading>
            <Checkbox
              :model-value="selectedIds.has(item.id)"
              :aria-label="t('notificationsPage.selectItem')"
              class="mt-0.5 shrink-0"
              @update:model-value="(val) => toggleSelect(item.id, Boolean(val))"
            />
          </template>
        </NotificationItem>
      </div>

      <Empty v-else class="border-0 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BellOff />
          </EmptyMedia>
          <EmptyTitle>
            {{
              hasActiveFilters
                ? t('notificationsPage.filteredEmptyTitle')
                : readFilter === 'unread'
                  ? t('notification.emptyUnreadTitle')
                  : t('notification.emptyAllTitle')
            }}
          </EmptyTitle>
          <EmptyDescription>
            {{
              hasActiveFilters
                ? t('notificationsPage.filteredEmptyDesc')
                : readFilter === 'unread'
                  ? t('notification.emptyUnreadDesc')
                  : t('notification.emptyAllDesc')
            }}
          </EmptyDescription>
        </EmptyHeader>
        <Button v-if="hasActiveFilters" type="button" variant="outline" size="sm" @click="resetFilters">
          {{ t('notificationsPage.resetFilters') }}
        </Button>
      </Empty>
    </CardContent>
  </Card>

  <AlertDialog v-model:open="clearConfirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t('notificationsPage.clearConfirmTitle') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t('notificationsPage.clearConfirmDescription') }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t('actions.cancel') }}</AlertDialogCancel>
        <AlertDialogAction @click="confirmClearAll">
          {{ t('notificationsPage.clearConfirmAction') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
