<script setup lang="ts">
import { RouterView } from 'vue-router'
import AppPreferencesActions from '@/components/admin/AppPreferencesActions.vue'
</script>

<template>
  <div class="relative flex min-h-svh flex-col items-center justify-center bg-muted/40 p-6">
    <div class="absolute top-4 right-4">
      <AppPreferencesActions />
    </div>

    <div class="w-full max-w-md">
      <RouterView />
    </div>
  </div>
</template>
