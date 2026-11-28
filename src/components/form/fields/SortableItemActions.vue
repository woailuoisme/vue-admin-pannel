<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ArrowDown, ArrowUp, Copy, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'

interface ActionButtonItem {
  key: 'up' | 'down' | 'clone' | 'remove'
  icon: Component
  ariaLabel: string
  disabled: boolean
  onClick: () => void
}

const {
  index,
  total,
  reorderable = false,
  cloneable = false,
  canClone = true,
  canDelete = true,
  disabled = false,
  vertical = false,
} = defineProps<{
  index: number
  total: number
  reorderable?: boolean
  cloneable?: boolean
  canClone?: boolean
  canDelete?: boolean
  disabled?: boolean
  vertical?: boolean
}>()

const emit = defineEmits<{
  'move-up': []
  'move-down': []
  clone: []
  remove: []
}>()

const { t } = useI18n()

const visibleActions = computed<readonly ActionButtonItem[]>(() => {
  const byKey: Record<ActionButtonItem['key'], ActionButtonItem | null> = {
    up: reorderable
      ? {
          key: 'up',
          icon: ArrowUp,
          ariaLabel: t('table.moveUp'),
          disabled: disabled || index === 0,
          onClick: () => emit('move-up'),
        }
      : null,
    down: reorderable
      ? {
          key: 'down',
          icon: ArrowDown,
          ariaLabel: t('table.moveDown'),
          disabled: disabled || index === total - 1,
          onClick: () => emit('move-down'),
        }
      : null,
    clone: cloneable
      ? {
          key: 'clone',
          icon: Copy,
          ariaLabel: t('form.cloneItem'),
          disabled: disabled || !canClone,
          onClick: () => emit('clone'),
        }
      : null,
    remove: {
      key: 'remove',
      icon: Trash2,
      ariaLabel: t('actions.delete'),
      disabled: disabled || !canDelete,
      onClick: () => emit('remove'),
    },
  }

  const order: readonly ActionButtonItem['key'][] = vertical
    ? ['up', 'clone', 'remove', 'down']
    : ['up', 'down', 'clone', 'remove']

  return order.map((key) => byKey[key]).filter((item): item is ActionButtonItem => item !== null)
})
</script>

<template>
  <Button
    v-for="action in visibleActions"
    :key="action.key"
    type="button"
    variant="ghost"
    size="icon-xs"
    :disabled="action.disabled"
    :aria-label="action.ariaLabel"
    @click="action.onClick"
  >
    <component :is="action.icon" />
  </Button>
</template>
