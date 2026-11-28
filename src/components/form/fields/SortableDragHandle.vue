<script setup lang="ts">
import { GripVertical } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'

const { disabled = false } = defineProps<{
  disabled?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <Button
    type="button"
    variant="ghost"
    size="icon-xs"
    :disabled="disabled"
    :aria-label="t('form.dragToReorder')"
    :class="cn('shrink-0 text-muted-foreground', !disabled && 'cursor-grab active:cursor-grabbing')"
  >
    <GripVertical />
  </Button>
</template>
