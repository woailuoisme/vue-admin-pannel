<script setup lang="ts">
import { computed } from 'vue'
import { Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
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
import type { NavBreadcrumbItem } from './navigation'

const props = defineProps<{
  sectionTitle?: string
  breadcrumbs?: readonly NavBreadcrumbItem[]
}>()

const emit = defineEmits<{
  openCommand: []
}>()

const { t } = useI18n()

const trail = computed<NavBreadcrumbItem[]>(() => {
  if (props.breadcrumbs && props.breadcrumbs.length > 0) {
    return [...props.breadcrumbs]
  }
  if (props.sectionTitle) {
    return [{ id: 'current', title: props.sectionTitle }]
  }
  return []
})
</script>

<template>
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

          <template v-for="(crumb, idx) in trail" :key="crumb.id">
            <BreadcrumbSeparator class="hidden md:block" />
            <BreadcrumbItem>
              <BreadcrumbPage v-if="idx === trail.length - 1">{{ crumb.title }}</BreadcrumbPage>
              <BreadcrumbLink v-else-if="crumb.to" as-child class="hidden md:inline-flex">
                <RouterLink :to="crumb.to">{{ crumb.title }}</RouterLink>
              </BreadcrumbLink>
              <span v-else class="hidden text-muted-foreground md:inline">
                {{ crumb.title }}
              </span>
            </BreadcrumbItem>
          </template>
        </BreadcrumbList>
      </Breadcrumb>
    </div>

    <div class="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        class="hidden sm:inline-flex"
        @click="emit('openCommand')"
      >
        <Search data-icon="inline-start" />
        <span>{{ t('actions.searchShortcut') }}</span>
        <Kbd>⌘K</Kbd>
      </Button>
      <NotificationBell />
      <AppPreferencesActions />
    </div>
  </header>
</template>
