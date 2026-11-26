<script setup lang="ts">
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

defineProps<{
  sectionTitle: string
}>()

const emit = defineEmits<{
  openCommand: []
}>()

const { t } = useI18n()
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
          <BreadcrumbSeparator class="hidden md:block" />
          <BreadcrumbItem>
            <BreadcrumbPage>{{ sectionTitle }}</BreadcrumbPage>
          </BreadcrumbItem>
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
