<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useMagicKeys } from '@vueuse/core'
import {
  ChevronUp,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  RotateCcw,
  Search,
  ShoppingCart,
  Users,
} from '@lucide/vue'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import AppPreferencesActions from '@/components/AppPreferencesActions.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { useAuthStore } from '@/stores/auth'

const isMockEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK === 'true'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const queryClient = useQueryClient()
const { t } = useI18n()

const commandOpen = shallowRef(false)
const resettingMock = shallowRef(false)

const { Meta_K, Ctrl_K } = useMagicKeys({
  passive: false,
  onEventFired(e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
    }
  },
})

watch(
  () => Boolean(Meta_K?.value || Ctrl_K?.value),
  (pressed) => {
    if (pressed) {
      commandOpen.value = !commandOpen.value
    }
  },
)

const navGroups = computed(() => [
  {
    label: t('nav.overview'),
    items: [{ title: t('nav.overview'), to: '/', icon: LayoutDashboard }],
  },
  {
    label: t('nav.catalog'),
    items: [
      { title: t('nav.categories'), to: '/categories', icon: FolderTree },
      { title: t('nav.products'), to: '/products', icon: Package },
    ],
  },
  {
    label: t('nav.sales'),
    items: [{ title: t('nav.orders'), to: '/orders', icon: ShoppingCart }],
  },
  {
    label: t('nav.system'),
    items: [{ title: t('nav.users'), to: '/users', icon: Users }],
  },
])

const allNavItems = computed(() => navGroups.value.flatMap((g) => g.items))

const activeSectionTitle = computed(() => {
  return (
    allNavItems.value.find(
      (item) => item.to !== '/' && (route.path === item.to || route.path.startsWith(`${item.to}/`)),
    )?.title ?? t('nav.overview')
  )
})

const userInitials = computed(() => {
  const name = authStore.user?.name ?? 'AD'
  return name.slice(0, 2).toUpperCase()
})

function isRouteActive(target: string): boolean {
  if (target === '/') {
    return route.path === '/'
  }
  return route.path === target || route.path.startsWith(`${target}/`)
}

async function handleSignOut() {
  try {
    await authStore.signOut()
  } finally {
    queryClient.clear()
    await router.push('/login')
  }
}

async function handleResetMock() {
  if (!isMockEnabled) return
  resettingMock.value = true
  try {
    const { resetMockDatabase } = await import('@/mocks/db')
    await resetMockDatabase()
    await queryClient.invalidateQueries()
    toast.success(t('actions.resetMockSuccess'))
  } catch {
    toast.error(t('actions.resetMockFailed'))
  } finally {
    resettingMock.value = false
  }
}

async function navigateTo(to: string) {
  commandOpen.value = false
  await router.push(to)
}
</script>

<template>
  <SidebarProvider>
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" as-child>
              <RouterLink to="/">
                <div
                  class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
                >
                  <LayoutDashboard class="size-4" />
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
        <SidebarGroup v-for="group in navGroups" :key="group.label">
          <SidebarGroupLabel>{{ group.label }}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem v-for="item in group.items" :key="item.to">
                <SidebarMenuButton
                  as-child
                  :is-active="isRouteActive(item.to)"
                  :tooltip="item.title"
                >
                  <RouterLink :to="item.to">
                    <component :is="item.icon" />
                    <span>{{ item.title }}</span>
                  </RouterLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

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
                      {{ authStore.user?.name || 'Admin' }}
                    </span>
                    <span class="truncate text-xs text-muted-foreground">
                      {{ authStore.user?.email }}
                    </span>
                  </div>
                  <ChevronUp class="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" class="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel class="flex items-center justify-between">
                    <span class="truncate">{{ authStore.user?.name }}</span>
                    <Badge :variant="authStore.isAdmin ? 'default' : 'secondary'">
                      {{ authStore.user?.role }}
                    </Badge>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <template v-if="isMockEnabled">
                    <DropdownMenuItem :disabled="resettingMock" @click="handleResetMock">
                      <RotateCcw />
                      <span>{{ t('actions.resetMock') }}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </template>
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
      <SidebarRail />
    </Sidebar>

    <SidebarInset>
      <header class="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <div class="flex items-center gap-2">
          <SidebarTrigger class="-ml-1" />
          <Separator orientation="vertical" class="mr-1 h-4 self-center" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem class="hidden md:block">
                <BreadcrumbLink as-child>
                  <RouterLink to="/">{{ t('app.name') }}</RouterLink>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator class="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{{ activeSectionTitle }}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div class="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            class="hidden sm:inline-flex"
            @click="commandOpen = true"
          >
            <Search data-icon="inline-start" />
            <span>{{ t('actions.searchShortcut') }}</span>
            <Kbd>⌘K</Kbd>
          </Button>
          <AppPreferencesActions />
        </div>
      </header>

      <main class="flex flex-1 flex-col gap-6 p-6">
        <Alert v-if="authStore.user && !authStore.isAdmin">
          <AlertTitle>{{ t('auth.viewerTitle') }}</AlertTitle>
          <AlertDescription>{{ t('auth.viewerBanner') }}</AlertDescription>
        </Alert>

        <RouterView />
      </main>
    </SidebarInset>

    <CommandDialog v-model:open="commandOpen">
      <CommandInput :placeholder="t('nav.commandPlaceholder')" />
      <CommandList>
        <CommandEmpty>{{ t('nav.commandEmpty') }}</CommandEmpty>
        <CommandGroup :heading="t('nav.commandGroup')">
          <CommandItem
            v-for="item in allNavItems"
            :key="item.to"
            :value="item.title"
            @select="navigateTo(item.to)"
          >
            <component :is="item.icon" />
            <span>{{ item.title }}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  </SidebarProvider>
</template>
