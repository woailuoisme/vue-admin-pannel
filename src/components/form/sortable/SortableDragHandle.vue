<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import { m } from '@/paraglide/messages'

const { disabled = false } = defineProps<{
  disabled?: boolean
}>()
</script>

<template>
  <Button
    type="button"
    variant="ghost"
    size="icon-xs"
    :disabled="disabled"
    :aria-label="m.form_drag_to_reorder()"
    :class="cn('shrink-0 text-muted-foreground', !disabled && 'cursor-grab active:cursor-grabbing')"
  >
    <GripVertical />
  </Button>
</template>
