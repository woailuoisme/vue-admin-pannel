<script setup lang="ts">
import { computed } from 'vue'
import { Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { SafeTooltip } from '@/components/feedback'
import { NotificationBell } from '@/components/notification'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import AppPreferencesActions from './AppPreferencesActions.vue'
import RealtimeStatusBadge from './RealtimeStatusBadge.vue'
import type { NavBreadcrumbItem } from './navigation'

const { sectionTitle = undefined, breadcrumbs = undefined } = defineProps<{
  sectionTitle?: string
  breadcrumbs?: readonly NavBreadcrumbItem[]
}>()

const emit = defineEmits<{
  openCommand: []
}>()

const { t } = useI18n()

const isApplePlatform =
  typeof navigator === 'undefined'
    ? true
    : /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '')

const shortcutLabel = isApplePlatform ? '⌘K' : 'Ctrl+K'

const trail = computed<NavBreadcrumbItem[]>(() => {
  if (breadcrumbs && breadcrumbs.length > 0) {
    return [...breadcrumbs]
  }
  if (sectionTitle) {
    return [{ id: 'current', title: sectionTitle }]
  }
  return []
})

const isHomeOnly = computed(() => trail.value.length === 1 && trail.value[0]?.to === '/')
</script>

<template>
  <header
    class="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/85 px-4 backdrop-blur-md supports-backdrop-filter:bg-background/75"
  >
    <div class="flex min-w-0 items-center gap-2">
      <SidebarTrigger class="-ml-1 shrink-0" />
      <Separator orientation="vertical" class="mr-1 h-4 self-center" />
      <Breadcrumb class="min-w-0">
        <BreadcrumbList class="flex-nowrap">
          <BreadcrumbItem v-if="isHomeOnly" class="min-w-0">
            <BreadcrumbPage class="truncate">{{ trail[0]!.title }}</BreadcrumbPage>
          </BreadcrumbItem>

          <template v-else>
            <BreadcrumbItem class="hidden md:block">
              <BreadcrumbLink as-child>
                <RouterLink to="/">{{ t('nav.home') }}</RouterLink>
              </BreadcrumbLink>
            </BreadcrumbItem>

            <template v-for="(crumb, idx) in trail" :key="crumb.id">
              <BreadcrumbSeparator class="hidden md:block" />
              <BreadcrumbItem class="min-w-0">
                <BreadcrumbPage v-if="idx === trail.length - 1" class="truncate">{{ crumb.title }}</BreadcrumbPage>
                <BreadcrumbLink v-else-if="crumb.to" as-child class="hidden md:inline-flex">
                  <RouterLink :to="crumb.to">{{ crumb.title }}</RouterLink>
                </BreadcrumbLink>
                <span v-else class="hidden text-muted-foreground md:inline">
                  {{ crumb.title }}
                </span>
              </BreadcrumbItem>
            </template>
          </template>
        </BreadcrumbList>
      </Breadcrumb>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <SafeTooltip :content="`${t('actions.searchShortcut')} (${shortcutLabel})`">
        <Button
          variant="outline"
          class="w-8 max-sm:px-0! sm:w-48 sm:justify-between sm:px-2.5 md:w-60 lg:w-72"
          :aria-label="t('actions.searchShortcut')"
          @click="emit('openCommand')"
        >
          <span class="flex min-w-0 items-center gap-2 text-muted-foreground">
            <Search data-icon="inline-start" />
            <span class="hidden truncate font-normal sm:inline">
              {{ t('actions.searchShortcut') }}
            </span>
          </span>
          <Kbd class="hidden shrink-0 sm:inline-flex">{{ shortcutLabel }}</Kbd>
        </Button>
      </SafeTooltip>
      <RealtimeStatusBadge />
      <NotificationBell />
      <AppPreferencesActions />
    </div>
  </header>
</template>
