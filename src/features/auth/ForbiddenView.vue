<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, Home, ShieldAlert } from '@lucide/vue'
import { navigateSafely, tryUseRouter } from '@/router/navigation'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'
import { notify } from '@/components/notification'
import { m } from '@/paraglide/messages'

const router = tryUseRouter()

const actions = computed<EmptyStateAction[]>(() => [
  {
    key: 'home',
    label: m.auth_back_home(),
    icon: Home,
    variant: 'default',
    onClick: () => {
      if (router) {
        void navigateSafely(router, '/', notify.error, m.actions_operation_failed())
      }
    },
  },
  {
    key: 'back',
    label: m.auth_back_previous(),
    icon: ArrowLeft,
    variant: 'outline',
    onClick: () => router?.back(),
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
