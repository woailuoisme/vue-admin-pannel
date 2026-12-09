<script setup lang="ts">
import { shallowRef } from 'vue'
import { RouterView } from 'vue-router'
import { BackToTop, ErrorAlert, NetworkStatusBanner, TopProgressBar } from '@/components/feedback'
import { AppCommandPalette, AppSidebar, AppTopbar, provideSidebarNav, useAppNavigation } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { useDocumentTitle } from '@/composables/useDocumentTitle'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'

const isMockEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK === 'true'

async function handleResetMock() {
  const { resetMockWorkspace } = await import('@/mocks/reset')
  await resetMockWorkspace()
}

const authStore = useAuthStore()
const commandOpen = shallowRef(false)
const {
  navGroups,
  allNavItems,
  breadcrumbs,
  activeSectionTitle,
  isRouteActive,
  isItemActive,
  isNodeOpen,
  setNodeOpen,
} = useAppNavigation()

provideSidebarNav({
  isRouteActive,
  isItemActive,
  isNodeOpen,
  setNodeOpen,
})

useDocumentTitle(activeSectionTitle)
</script>

<template>
  <TopProgressBar />
  <SidebarProvider>
    <AppSidebar :nav-groups="navGroups" :on-reset-mock="isMockEnabled ? handleResetMock : undefined" />

    <SidebarInset class="min-w-0">
      <AppTopbar :section-title="activeSectionTitle" :breadcrumbs="breadcrumbs" @open-command="commandOpen = true" />

      <main class="flex min-w-0 flex-1 flex-col gap-6 p-6 [overflow-anchor:none]">
        <NetworkStatusBanner />
        <ErrorAlert
          v-if="authStore.permissionsError"
          :description="authStore.permissionsError"
          @retry="authStore.syncAuthorization()"
        />
        <Alert v-else-if="authStore.user && !authStore.isAdmin">
          <AlertTitle>{{ m.auth_viewer_title() }}</AlertTitle>
          <AlertDescription>{{ m.auth_viewer_banner() }}</AlertDescription>
        </Alert>

        <RouterView />
      </main>
    </SidebarInset>

    <AppCommandPalette v-model:open="commandOpen" :nav-items="allNavItems" />
    <BackToTop />
  </SidebarProvider>
</template>
