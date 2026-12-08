<script setup lang="ts">
import { motion } from 'motion-v'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

const { label, submitting = false } = defineProps<{
  label: string
  submitting?: boolean
}>()
</script>

<template>
  <motion.div
    class="w-full"
    :while-press="{ scale: 0.98 }"
    :transition="{ type: 'spring', stiffness: 520, damping: 34 }"
  >
    <Button type="submit" class="w-full" :disabled="submitting">
      <Spinner v-if="submitting" data-icon="inline-start" />
      <slot v-else name="icon" />
      {{ label }}
    </Button>
  </motion.div>
</template>
