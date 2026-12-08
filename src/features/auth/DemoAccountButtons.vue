<script setup lang="ts">
import { ShieldCheck, UserCheck } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { m } from '@/paraglide/messages'

const { title } = defineProps<{
  title: string
}>()

const emit = defineEmits<{
  select: [role: 'admin' | 'viewer']
}>()
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="text-xs font-medium text-muted-foreground">
      {{ title }}
    </p>
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Button type="button" variant="outline" size="sm" @click="emit('select', 'admin')">
        <ShieldCheck data-icon="inline-start" />
        {{ m.auth_demo_admin() }}
      </Button>
      <Button type="button" variant="outline" size="sm" @click="emit('select', 'viewer')">
        <UserCheck data-icon="inline-start" />
        {{ m.auth_demo_viewer() }}
      </Button>
    </div>
  </div>
</template>
