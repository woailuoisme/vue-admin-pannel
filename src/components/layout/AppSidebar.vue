<script setup lang="ts">
import { watch } from 'vue'
import { LayoutDashboard } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import { scrollPageTopIfSamePath } from '@/router/scroll'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import AppSidebarNavItem from './AppSidebarNavItem.vue'
import AppSidebarUserMenu from './AppSidebarUserMenu.vue'
import type { ResolvedNavGroup } from './navigation'

const { navGroups, onResetMock = undefined } = defineProps<{
  navGroups: readonly ResolvedNavGroup[]
  onResetMock?: () => Promise<void>
}>()

const { t } = useI18n()
const route = useRoute()
const { isMobile, setOpenMobile } = useSidebar()

watch(
  () => route.fullPath,
  () => {
    if (isMobile.value) {
      setOpenMobile(false)
    }
  },
)

function handleBrandClick() {
  scrollPageTopIfSamePath('/', route.fullPath, Boolean(route.hash))
  if (isMobile.value && route.fullPath === '/') {
    setOpenMobile(false)
  }
}
</script>

<template>
  <Sidebar collapsible="icon">
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" as-child>
            <RouterLink to="/" @click="handleBrandClick">
              <div class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <LayoutDashboard />
              </div>
              <div class="grid flex-1 text-left text-sm leading-tight">
                <span class="truncate font-semibold">{{ t('app.name') }}</span>
                <span class="truncate text-xs text-muted-foreground">
                  {{ t('app.subtitle') }}
                </span>
              </div>
            </RouterLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>

    <SidebarContent>
      <SidebarGroup v-for="group in navGroups" :key="group.key">
        <SidebarGroupLabel v-if="group.label">{{ group.label }}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <AppSidebarNavItem v-for="item in group.items" :key="item.id" :item="item" />
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>

    <AppSidebarUserMenu :on-reset-mock="onResetMock" />
    <SidebarRail />
  </Sidebar>
</template>
