<script setup lang="ts" generic="TContext = void">
import { computed, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import type { Action } from './builders'

export interface ResolvedDropdownActionItem<T> {
  action: Action<T>
  key: string
  label: string
  icon?: Component
  to?: string
  disabled: boolean
}

const { regularItems, destructiveItems } = defineProps<{
  regularItems: readonly ResolvedDropdownActionItem<TContext>[]
  destructiveItems: readonly ResolvedDropdownActionItem<TContext>[]
}>()

const emit = defineEmits<{
  trigger: [action: Action<TContext>]
}>()

const groups = computed(() =>
  (
    [
      { key: 'regular', variant: 'default', items: regularItems },
      { key: 'destructive', variant: 'destructive', items: destructiveItems },
    ] as const
  ).filter((group) => group.items.length > 0),
)
</script>

<template>
  <template v-for="(group, index) in groups" :key="group.key">
    <DropdownMenuSeparator v-if="index > 0" />
    <DropdownMenuGroup>
      <template v-for="item in group.items" :key="item.key">
        <DropdownMenuItem v-if="item.to && !item.disabled" as-child :variant="group.variant">
          <RouterLink :to="item.to" class="flex w-full items-center">
            <component :is="item.icon" v-if="item.icon" />
            <span>{{ item.label }}</span>
          </RouterLink>
        </DropdownMenuItem>
        <DropdownMenuItem
          v-else
          :disabled="item.disabled"
          :variant="group.variant"
          @click="emit('trigger', item.action)"
        >
          <component :is="item.icon" v-if="item.icon" />
          <span>{{ item.label }}</span>
        </DropdownMenuItem>
      </template>
    </DropdownMenuGroup>
  </template>
</template>
