<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { BellOff, Check, CheckCheck, Search, Trash2, X } from '@lucide/vue'
import { ConfirmDialog, EmptyState } from '@/components/feedback'
import { NotificationItem, useNotificationCenter, type NotificationStatus } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { createEnumSetter } from '@/lib/reactive'
import { m } from '@/paraglide/messages'

type ReadFilter = 'all' | 'unread'
type StatusFilter = 'all' | NotificationStatus

const selectAllId = useId()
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
  { value: 'all', label: m.notifications_page_status_all() },
  { value: 'info', label: m.notifications_page_status_info() },
  { value: 'success', label: m.notifications_page_status_success() },
  { value: 'warning', label: m.notifications_page_status_warning() },
  { value: 'danger', label: m.notifications_page_status_danger() },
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

const onReadFilterChange = createEnumSetter<ReadFilter>(['all', 'unread'], (val) => {
  readFilter.value = val
})

const onStatusFilterChange = createEnumSetter<StatusFilter>(['all', 'info', 'success', 'warning', 'danger'], (val) => {
  statusFilter.value = val
})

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
    <CardContent class="flex flex-col gap-4">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <InputGroup class="md:max-w-sm">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            :model-value="rawSearch"
            :placeholder="m.notifications_page_search_placeholder()"
            @update:model-value="onSearchInput"
          />
          <InputGroupAddon v-if="rawSearch" align="inline-end">
            <InputGroupButton size="icon-xs" :aria-label="m.notifications_page_clear_search()" @click="clearSearch">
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
              {{ m.notifications_page_filter_all() }}
            </ToggleGroupItem>
            <ToggleGroupItem value="unread">
              {{ m.notifications_page_filter_unread() }}
              <span v-if="unreadCount > 0" class="text-xs text-muted-foreground"> ({{ unreadCount }}) </span>
            </ToggleGroupItem>
          </ToggleGroup>

          <Button type="button" variant="outline" size="sm" :disabled="unreadCount === 0" @click="markAllAsRead">
            <CheckCheck data-icon="inline-start" />
            {{ m.notification_mark_all_read() }}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="notifications.length === 0"
            @click="clearConfirmOpen = true"
          >
            <Trash2 data-icon="inline-start" />
            {{ m.notification_clear_all() }}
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
          <Field v-if="filteredItems.length > 0" orientation="horizontal" class="w-auto gap-2">
            <Checkbox
              :id="selectAllId"
              :model-value="selectAllState"
              :aria-label="m.notifications_page_select_all()"
              @update:model-value="(val) => toggleSelectAll(Boolean(val))"
            />
            <FieldLabel :for="selectAllId" class="cursor-pointer text-xs font-normal text-muted-foreground">
              {{ m.notifications_page_select_all() }}
            </FieldLabel>
          </Field>

          <template v-if="selectedIds.size > 0">
            <Separator orientation="vertical" class="h-4" />
            <span class="text-xs font-medium text-muted-foreground">
              {{ m.notifications_page_selected_count({ count: selectedIds.size }) }}
            </span>
            <Button type="button" variant="outline" size="sm" @click="handleBulkMarkRead">
              <Check data-icon="inline-start" />
              {{ m.notifications_page_bulk_mark_read() }}
            </Button>
            <Button type="button" variant="destructive" size="sm" @click="handleBulkDelete">
              <Trash2 data-icon="inline-start" />
              {{ m.notifications_page_bulk_delete() }}
            </Button>
            <Button type="button" variant="ghost" size="sm" @click="selectedIds = new Set()">
              {{ m.notifications_page_clear_selection() }}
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
              :aria-label="m.notifications_page_select_item()"
              class="mt-0.5 shrink-0"
              @update:model-value="(val) => toggleSelect(item.id, Boolean(val))"
            />
          </template>
        </NotificationItem>
      </div>

      <EmptyState
        v-else
        :icon="BellOff"
        :title="
          hasActiveFilters
            ? m.notifications_page_filtered_empty_title()
            : readFilter === 'unread'
              ? m.notification_empty_unread_title()
              : m.notification_empty_all_title()
        "
        :description="
          hasActiveFilters
            ? m.notifications_page_filtered_empty_desc()
            : readFilter === 'unread'
              ? m.notification_empty_unread_desc()
              : m.notification_empty_all_desc()
        "
        class="border-0 py-16"
      >
        <template v-if="hasActiveFilters" #actions>
          <Button type="button" variant="outline" size="sm" @click="resetFilters">
            {{ m.notifications_page_reset_filters() }}
          </Button>
        </template>
      </EmptyState>
    </CardContent>
  </Card>

  <ConfirmDialog
    v-model:open="clearConfirmOpen"
    :title="m.notifications_page_clear_confirm_title()"
    :description="m.notifications_page_clear_confirm_description()"
    :confirm-label="m.notifications_page_clear_confirm_action()"
    variant="destructive"
    @confirm="confirmClearAll"
  />
</template>
