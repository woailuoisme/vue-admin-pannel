<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, Home, ShieldAlert } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'
import { m } from '@/paraglide/messages'

const router = useRouter()

const actions = computed<EmptyStateAction[]>(() => [
  {
    key: 'home',
    label: m.auth_back_home(),
    icon: Home,
    variant: 'default',
    onClick: () => void router.push('/'),
  },
  {
    key: 'back',
    label: m.auth_back_previous(),
    icon: ArrowLeft,
    variant: 'outline',
    onClick: () => router.back(),
  },
])
</script>

<template>
  <div class="flex min-h-[60dvh] items-center justify-center p-6">
    <EmptyState
      :icon="ShieldAlert"
      :title="m.auth_forbidden_title()"
      :description="m.auth_forbidden_description()"
      :actions="actions"
    />
  </div>
</template>
