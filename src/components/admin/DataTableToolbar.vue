<script setup lang="ts" generic="TData extends object">
import { computed, shallowRef, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { RotateCcw, Search, SlidersHorizontal } from '@lucide/vue'
import type { AdminTableFeatures } from '@/composables/useResourceList'
import type { VueTable } from '@tanstack/vue-table'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface FacetFilterOption {
  label: string
  value: string
}

export interface FacetFilterConfig {
  key: string
  label: string
  allLabel?: string
  options: readonly FacetFilterOption[]
}

const props = defineProps<{
  table: VueTable<AdminTableFeatures, TData>
  search: string
  searchPlaceholder?: string
  facets?: readonly FacetFilterConfig[]
  filters?: Record<string, unknown>
}>()

const emit = defineEmits<{
  'update:search': [value: string]
  'update:filter': [key: string, value: string | undefined]
  reset: []
}>()

const ALL_FILTER_VALUE = '__all__'

const localSearch = shallowRef(props.search)

watch(
  () => props.search,
  (val) => {
    if (val !== localSearch.value) {
      localSearch.value = val
    }
  },
)

const commitSearch = useDebounceFn((val: string) => {
  emit('update:search', val)
}, 250)

function onSearchInput(val: string | number) {
  const str = String(val)
  localSearch.value = str
  commitSearch(str)
}

const hasActiveFilters = computed(() => {
  if (localSearch.value.trim().length > 0) return true
  if (!props.filters) return false
  return Object.values(props.filters).some((v) => v !== undefined && v !== null && v !== '')
})

const hideableColumns = computed(() =>
  props.table.getAllColumns().filter((col) => col.getCanHide()),
)
</script>

<template>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex flex-1 flex-wrap items-center gap-2">
      <InputGroup class="w-full sm:max-w-72">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          :model-value="localSearch"
          :placeholder="searchPlaceholder || '搜索关键词...'"
          @update:model-value="onSearchInput"
        />
      </InputGroup>

      <template v-if="facets?.length">
        <Select
          v-for="facet in facets"
          :key="facet.key"
          :model-value="
            filters?.[facet.key] != null ? String(filters[facet.key]) : ALL_FILTER_VALUE
          "
          @update:model-value="
            (val) =>
              emit('update:filter', facet.key, val === ALL_FILTER_VALUE ? undefined : String(val))
          "
        >
          <SelectTrigger class="w-36">
            <SelectValue :placeholder="facet.label" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem :value="ALL_FILTER_VALUE">
                {{ facet.allLabel || `全部${facet.label}` }}
              </SelectItem>
              <SelectItem v-for="opt in facet.options" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </template>

      <Button v-if="hasActiveFilters" variant="ghost" size="sm" @click="emit('reset')">
        <RotateCcw data-icon="inline-start" />
        重置
      </Button>
    </div>

    <div class="flex items-center gap-2">
      <slot name="extra-actions" />
      <DropdownMenu v-if="hideableColumns.length > 0">
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="sm">
            <SlidersHorizontal data-icon="inline-start" />
            列显示
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel>切换可见列</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              v-for="column in hideableColumns"
              :key="column.id"
              :model-value="column.getIsVisible()"
              @update:model-value="(val) => column.toggleVisibility(Boolean(val))"
            >
              {{
                typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id
              }}
            </DropdownMenuCheckboxItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>
