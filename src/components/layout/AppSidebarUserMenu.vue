<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { storeToRefs } from 'pinia'
import { Bell, ChevronUp, LogOut, RotateCcw, User } from '@lucide/vue'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { notify, useNotificationCenter } from '@/components/notification'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar'
import { useAuthStore } from '@/stores/auth'

const { onResetMock = undefined } = defineProps<{
  onResetMock?: () => Promise<void>
}>()

const router = useRouter()
const authStore = useAuthStore()
const { user, isAdmin } = storeToRefs(authStore)
const queryClient = useQueryClient()
const { t } = useI18n()
const { unreadCount } = useNotificationCenter()
const { isMobile, setOpenMobile } = useSidebar()

const resettingMock = shallowRef(false)

const userInitials = computed(() => {
  const name = user.value?.name?.trim() || 'AD'
  return name.slice(0, 2).toUpperCase()
})

function closeMobileSidebar() {
  if (isMobile.value) {
    setOpenMobile(false)
  }
}

async function handleSignOut() {
  closeMobileSidebar()
  try {
    await authStore.signOut()
  } finally {
    queryClient.clear()
    await router.push('/login')
  }
}

async function handleResetMock() {
  if (!onResetMock) return
  resettingMock.value = true
  try {
    await onResetMock()
    await queryClient.invalidateQueries()
    notify.success(t('actions.resetMockSuccess'))
  } catch {
    notify.error(t('actions.resetMockFailed'))
  } finally {
    resettingMock.value = false
  }
}
</script>

<template>
  <SidebarFooter>
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <SidebarMenuButton size="lg">
              <Avatar size="sm">
                <AvatarFallback>{{ userInitials }}</AvatarFallback>
              </Avatar>
              <div class="grid flex-1 text-left text-sm leading-tight">
                <span class="truncate font-medium">
                  {{ user?.name || 'Admin' }}
                </span>
                <span class="truncate text-xs text-muted-foreground">
                  {{ user?.email }}
                </span>
              </div>
              <ChevronUp class="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" class="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel class="flex items-center justify-between">
                <span class="truncate">{{ user?.name }}</span>
                <Badge :variant="isAdmin ? 'default' : 'secondary'">
                  {{ user?.role }}
                </Badge>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem as-child>
                <RouterLink to="/profile" @click="closeMobileSidebar">
                  <User />
                  <span>{{ t('nav.profile') }}</span>
                </RouterLink>
              </DropdownMenuItem>
              <DropdownMenuItem as-child>
                <RouterLink to="/notifications" @click="closeMobileSidebar">
                  <Bell />
                  <span>{{ t('nav.notifications') }}</span>
                  <Badge v-if="unreadCount > 0" variant="secondary" class="ml-auto">
                    {{ unreadCount > 99 ? '99+' : unreadCount }}
                  </Badge>
                </RouterLink>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <template v-if="onResetMock">
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem :disabled="resettingMock" @click="handleResetMock">
                  <RotateCcw />
                  <span>{{ t('actions.resetMock') }}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </template>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem @click="handleSignOut">
                <LogOut />
                <span>{{ t('actions.signOut') }}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  </SidebarFooter>
</template>
