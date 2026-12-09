<script setup lang="ts">
import { computed, watch, type Component } from 'vue'
import { useMagicKeys } from '@vueuse/core'
import { Languages, Moon, Palette, Search, Sun } from '@lucide/vue'
import { ListboxFilter, ListboxGroupLabel } from 'reka-ui'
import { navigateSafely, tryUseRouter } from '@/router/navigation'
import { notify } from '@/components/notification'
import { useGlobalSearch } from '@/composables/useGlobalSearch'
import { useThemeToggle } from '@/composables/useThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Command, CommandGroup, CommandItem, CommandList, CommandSeparator } from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon } from '@/components/ui/input-group'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import type { ResourceMetaEntry } from '@/lib/resource-meta'
import { toggleAppLocale } from '@/locales'
import { appResources } from '@/resources'
import type { NavFlatLeafItem } from './navigation'
import { m } from '@/paraglide/messages'

interface PaletteEntry {
  key: string
  value: string
  label: string
  icon: Component
  subtitle?: string
  badge?: string | number
  monoLabel?: boolean
  onSelect: () => void | Promise<void>
}

interface PaletteGroup {
  key: string
  label: string
  items: PaletteEntry[]
}

const open = defineModel<boolean>('open', { default: false })

const { navItems, searchResources } = defineProps<{
  navItems: readonly NavFlatLeafItem[]
  searchResources?: readonly ResourceMetaEntry[]
}>()

const router = tryUseRouter()
const {
  isDark: isDarkMode,
  toggleTheme,
  preset: activePreset,
  presets: themePresets,
  setThemePreset,
} = useThemeToggle()
const commandSearch = useGlobalSearch({ resources: () => searchResources ?? appResources })

watch(open, (isOpen) => {
  if (!isOpen) {
    commandSearch.resetSearch()
  }
})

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
      open.value = !open.value
    }
  },
)

const normalizedQuery = computed(() => commandSearch.keyword.value.trim().toLowerCase())

const filteredNavItems = computed(() => {
  const q = normalizedQuery.value
  if (!q) return navItems
  return navItems.filter((item) => {
    const groupLabel = item.groupTitle ?? item.parentTitle ?? ''
    const haystack = `${item.title} ${groupLabel} ${item.to}`.toLowerCase()
    return haystack.includes(q)
  })
})

const navCommandGroups = computed<PaletteGroup[]>(() => {
  const grouped = new Map<string, PaletteGroup>()

  for (const item of filteredNavItems.value) {
    const isExtra = item.source === 'extra'
    const fallbackKey = isExtra ? '__account__' : '__default__'
    const groupKey = item.groupKey ?? (item.parentTitle ? `parent:${item.parentTitle}` : fallbackKey)
    const groupLabel =
      item.groupTitle ?? item.parentTitle ?? (isExtra ? m.nav_command_account_group() : m.nav_command_group())

    let group = grouped.get(groupKey)
    if (!group) {
      group = { key: `nav-${groupKey}`, label: groupLabel, items: [] }
      grouped.set(groupKey, group)
    }

    group.items.push({
      key: `nav-item-${item.id ?? item.to}`,
      value: `${item.title} ${groupLabel}`.trim(),
      label: item.title,
      icon: item.icon,
      badge: item.badge,
      onSelect: () => navigateTo(item.to),
    })
  }

  return Array.from(grouped.values())
})

const searchCommandGroups = computed<PaletteGroup[]>(() =>
  commandSearch.groups.value.map((group) => ({
    key: `search-${group.resource}`,
    label: group.label,
    items: group.items.map((item) => ({
      key: `search-${group.resource}-${item.id}`,
      value: item.searchValue,
      label: item.title,
      icon: group.icon,
      subtitle: item.subtitle,
      monoLabel: item.monoTitle,
      onSelect: () => navigateTo(item.to),
    })),
  })),
)

const actionCommandGroup = computed<PaletteGroup | null>(() => {
  const q = normalizedQuery.value
  const items: PaletteEntry[] = []

  const toggleThemeLabel = m.nav_command_toggle_theme()
  if (!q || toggleThemeLabel.toLowerCase().includes(q)) {
    items.push({
      key: 'action-toggle-theme',
      value: toggleThemeLabel,
      label: toggleThemeLabel,
      icon: isDarkMode.value ? Sun : Moon,
      onSelect: handleToggleTheme,
    })
  }

  for (const item of themePresets) {
    const presetName = item.label()
    const presetLabel = m.nav_command_switch_theme_preset({ name: presetName })
    const searchTarget = `${presetLabel} theme ${item.value}`.toLowerCase()
    if (!q || searchTarget.includes(q)) {
      items.push({
        key: `action-theme-preset-${item.value}`,
        value: searchTarget,
        label: presetLabel,
        icon: Palette,
        badge: activePreset.value === item.value ? m.nav_command_active() : undefined,
        onSelect: () => {
          setThemePreset(item.value)
          open.value = false
        },
      })
    }
  }

  const toggleLocaleLabel = m.nav_command_toggle_locale()
  if (!q || toggleLocaleLabel.toLowerCase().includes(q)) {
    items.push({
      key: 'action-toggle-locale',
      value: toggleLocaleLabel,
      label: toggleLocaleLabel,
      icon: Languages,
      onSelect: handleToggleLocale,
    })
  }

  return items.length > 0 ? { key: 'actions', label: m.nav_command_actions(), items } : null
})

const orderedGroups = computed<PaletteGroup[]>(() => {
  const nav = navCommandGroups.value
  const search = searchCommandGroups.value
  const actions = actionCommandGroup.value ? [actionCommandGroup.value] : []

  if (normalizedQuery.value && search.length > 0) {
    return [...search, ...nav, ...actions]
  }
  return [...nav, ...search, ...actions]
})

const isSearching = computed(() => commandSearch.state.value.isPending || commandSearch.state.value.isExecuting)

async function navigateTo(to: string) {
  open.value = false
  if (router) {
    await navigateSafely(router, to, notify.error, m.actions_operation_failed())
  }
}

function handleToggleTheme() {
  toggleTheme()
  open.value = false
}

function handleToggleLocale() {
  toggleAppLocale()
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="top-[max(0.75rem,8dvh)] flex max-h-[min(84dvh,calc(100dvh-1.5rem))] max-w-[calc(100vw-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden rounded-xl! p-0 sm:top-[12dvh] sm:max-h-[min(80dvh,36rem)] sm:max-w-lg md:top-[15dvh] md:max-w-xl lg:max-w-2xl"
      :show-close-button="false"
    >
      <DialogHeader class="sr-only">
        <DialogTitle>{{ m.nav_command_title() }}</DialogTitle>
        <DialogDescription>{{ m.nav_command_description() }}</DialogDescription>
      </DialogHeader>

      <Command class="min-h-0 flex-1 rounded-xl! p-1">
        <div data-slot="command-input-wrapper" class="p-1 pb-0">
          <InputGroup
            class="h-9! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2!"
          >
            <ListboxFilter
              v-model="commandSearch.keyword.value"
              data-slot="command-input"
              auto-focus
              :placeholder="m.nav_command_placeholder()"
              class="w-full text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
            />
            <InputGroupAddon>
              <Spinner v-if="isSearching" />
              <Search v-else class="opacity-50" />
            </InputGroupAddon>
          </InputGroup>
        </div>

        <CommandList class="min-h-0 max-h-[calc(100dvh-11rem)] flex-1 sm:max-h-[min(56dvh,26rem)]">
          <Empty v-if="orderedGroups.length === 0" data-slot="command-empty" class="py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Spinner v-if="isSearching" />
                <Search v-else />
              </EmptyMedia>
              <EmptyTitle>{{ isSearching ? m.nav_command_searching() : m.nav_command_empty() }}</EmptyTitle>
            </EmptyHeader>
          </Empty>

          <template v-for="(group, index) in orderedGroups" :key="group.key">
            <CommandSeparator v-if="index > 0" />
            <CommandGroup>
              <ListboxGroupLabel
                data-slot="command-group-heading"
                class="flex items-center justify-between gap-2 px-2 py-1.5 text-xs font-medium text-muted-foreground"
              >
                <span>{{ group.label }}</span>
                <span class="tabular-nums text-muted-foreground/80">{{ group.items.length }}</span>
              </ListboxGroupLabel>

              <CommandItem
                v-for="entry in group.items"
                :key="entry.key"
                :value="`${entry.key}::${entry.value}`"
                @select="entry.onSelect"
              >
                <component :is="entry.icon" />
                <span :class="cn('min-w-0 truncate', entry.monoLabel && 'font-mono')">
                  {{ entry.label }}
                </span>
                <span v-if="entry.subtitle" class="min-w-0 truncate text-xs text-muted-foreground">
                  {{ entry.subtitle }}
                </span>
                <Badge v-if="entry.badge !== undefined" variant="secondary" class="ml-auto shrink-0 tabular-nums">
                  {{ entry.badge }}
                </Badge>
              </CommandItem>
            </CommandGroup>
          </template>
        </CommandList>

        <div
          data-slot="command-footer"
          class="hidden items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground sm:flex"
        >
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1.5">
              <KbdGroup>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
              </KbdGroup>
              <span>{{ m.nav_command_hint_navigate() }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Kbd>↵</Kbd>
              <span>{{ m.nav_command_hint_select() }}</span>
            </span>
          </div>
          <span class="inline-flex items-center gap-1.5">
            <Kbd>ESC</Kbd>
            <span>{{ m.nav_command_hint_close() }}</span>
          </span>
        </div>
      </Command>
    </DialogContent>
  </Dialog>
</template>
