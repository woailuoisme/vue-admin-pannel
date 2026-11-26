<script setup lang="ts">
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'
import TopProgressBar from '@/components/feedback/TopProgressBar.vue'
import { AppCommandPalette, AppSidebar, AppTopbar, useAppNavigation } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const authStore = useAuthStore()
const commandOpen = shallowRef(false)
const { navGroups, allNavItems, activeSectionTitle, isRouteActive } = useAppNavigation()
</script>

<template>
  <TopProgressBar />
  <SidebarProvider>
    <AppSidebar :nav-groups="navGroups" :is-route-active="isRouteActive" />

    <SidebarInset>
      <AppTopbar :section-title="activeSectionTitle" @open-command="commandOpen = true" />

      <main class="flex flex-1 flex-col gap-6 p-6">
        <Alert v-if="authStore.user && !authStore.isAdmin">
          <AlertTitle>{{ t('auth.viewerTitle') }}</AlertTitle>
          <AlertDescription>{{ t('auth.viewerBanner') }}</AlertDescription>
        </Alert>

        <RouterView />
      </main>
    </SidebarInset>

    <AppCommandPalette v-model:open="commandOpen" :nav-items="allNavItems" />
  </SidebarProvider>
</template>
