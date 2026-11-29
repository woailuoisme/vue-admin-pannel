<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { Inbox } from '@lucide/vue'
import { Button, type ButtonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export interface EmptyStateAction {
  key: string
  label: string
  icon?: Component
  variant?: ButtonVariants['variant']
  onClick: () => void
}

const {
  icon = undefined,
  title = undefined,
  description = undefined,
  actions = undefined,
  class: className = undefined,
} = defineProps<{
  icon?: Component
  title?: string
  description?: string
  actions?: readonly EmptyStateAction[]
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <Empty :class="className">
    <EmptyHeader>
      <slot name="media">
        <EmptyMedia variant="icon">
          <component :is="icon ?? Inbox" aria-hidden="true" />
        </EmptyMedia>
      </slot>
      <EmptyTitle v-if="title">{{ title }}</EmptyTitle>
      <EmptyDescription v-if="description">{{ description }}</EmptyDescription>
    </EmptyHeader>

    <EmptyContent v-if="(actions && actions.length > 0) || $slots.actions || $slots.default">
      <div class="flex flex-wrap items-center justify-center gap-2">
        <Button
          v-for="act in actions"
          :key="act.key"
          type="button"
          :variant="act.variant ?? 'default'"
          size="sm"
          @click="act.onClick"
        >
          <component :is="act.icon" v-if="act.icon" data-icon="inline-start" />
          {{ act.label }}
        </Button>
        <slot name="actions" />
        <slot />
      </div>
    </EmptyContent>
  </Empty>
</template>
