<route lang="yaml">
meta:
  layout: default
</route>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, Home, ShieldAlert } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { EmptyState, type EmptyStateAction } from '@/components/feedback'

const router = useRouter()
const { t } = useI18n()

const actions = computed<EmptyStateAction[]>(() => [
  {
    key: 'home',
    label: t('auth.backHome'),
    icon: Home,
    variant: 'default',
    onClick: () => void router.push('/'),
  },
  {
    key: 'back',
    label: t('auth.backPrevious'),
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
      :title="t('auth.forbiddenTitle')"
      :description="t('auth.forbiddenDescription')"
      :actions="actions"
    />
  </div>
</template>
