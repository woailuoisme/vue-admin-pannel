<script setup lang="ts" generic="TContext = void">
import type { Component } from 'vue'
import { RouterLink } from 'vue-router'
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import type { Action } from './Action'

export interface ResolvedDropdownActionItem<T> {
  action: Action<T>
  key: string
  label: string
  icon?: Component
  to?: string
  disabled: boolean
  variant?: 'default' | 'destructive'
}

const { regularItems, destructiveItems } = defineProps<{
  regularItems: readonly ResolvedDropdownActionItem<TContext>[]
  destructiveItems: readonly ResolvedDropdownActionItem<TContext>[]
}>()

const emit = defineEmits<{
  trigger: [action: Action<TContext>]
}>()
</script>

<template>
  <DropdownMenuGroup v-if="regularItems.length > 0">
    <template v-for="item in regularItems" :key="item.key">
      <DropdownMenuItem v-if="item.to && !item.disabled" as-child>
        <RouterLink :to="item.to" class="flex w-full items-center gap-2">
          <component :is="item.icon" v-if="item.icon" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuItem v-else :disabled="item.disabled" @click="emit('trigger', item.action)">
        <component :is="item.icon" v-if="item.icon" />
        <span>{{ item.label }}</span>
      </DropdownMenuItem>
    </template>
  </DropdownMenuGroup>

  <DropdownMenuSeparator v-if="regularItems.length > 0 && destructiveItems.length > 0" />

  <DropdownMenuGroup v-if="destructiveItems.length > 0">
    <template v-for="item in destructiveItems" :key="item.key">
      <DropdownMenuItem v-if="item.to && !item.disabled" as-child variant="destructive">
        <RouterLink :to="item.to" class="flex w-full items-center gap-2">
          <component :is="item.icon" v-if="item.icon" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuItem v-else :disabled="item.disabled" variant="destructive" @click="emit('trigger', item.action)">
        <component :is="item.icon" v-if="item.icon" />
        <span>{{ item.label }}</span>
      </DropdownMenuItem>
    </template>
  </DropdownMenuGroup>
</template>
