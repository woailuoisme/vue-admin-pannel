<script setup lang="ts">
import { watch } from 'vue'
import { useMagicKeys } from '@vueuse/core'
import { Languages, Moon, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useResourceGlobalSearch } from '@/components/resource'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { cn } from 'cn'
import { toggleAppLocale } from '@/locales'
import type { NavFlatLeafItem } from './navigation'
import { useThemeToggle } from './useThemeToggle'

const open = defineModel<boolean>('open', { default: false })

defineProps<{
  navItems: readonly NavFlatLeafItem[]
}>()

const router = useRouter()
const { t } = useI18n()
const { isDark: isDarkMode, toggleTheme } = useThemeToggle()
const commandSearch = useResourceGlobalSearch()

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

async function navigateTo(to: string) {
  open.value = false
  await router.push(to)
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
  <CommandDialog v-model:open="open">
    <CommandInput
      :placeholder="t('nav.commandPlaceholder')"
      @update:model-value="(val: string) => (commandSearch.keyword.value = val)"
    />
    <CommandList>
      <CommandEmpty>
        {{
          commandSearch.state.value.isPending || commandSearch.state.value.isExecuting
            ? t('nav.commandSearching')
            : t('nav.commandEmpty')
        }}
      </CommandEmpty>

      <CommandGroup :heading="t('nav.commandGroup')">
        <CommandItem
          v-for="item in navItems"
          :key="item.to"
          :value="`${item.title} ${item.parentTitle ?? ''}`.trim()"
          @select="navigateTo(item.to)"
        >
          <component :is="item.icon" />
          <span>{{ item.title }}</span>
          <span v-if="item.parentTitle" class="ml-auto text-xs text-muted-foreground">
            {{ item.parentTitle }}
          </span>
        </CommandItem>
      </CommandGroup>

      <CommandGroup
        v-for="group in commandSearch.groups.value"
        :key="group.resource"
        :heading="group.label"
      >
        <CommandItem
          v-for="item in group.items"
          :key="`cmd-${group.resource}-${item.id}`"
          :value="item.searchValue"
          @select="navigateTo(item.to)"
        >
          <component :is="group.icon" />
          <span :class="cn(item.monoTitle && 'font-mono')">{{ item.title }}</span>
          <span v-if="item.subtitle" class="text-xs text-muted-foreground">
            {{ item.subtitle }}
          </span>
        </CommandItem>
      </CommandGroup>

      <CommandGroup :heading="t('nav.commandActions')">
        <CommandItem :value="t('nav.commandToggleTheme')" @select="handleToggleTheme">
          <Sun v-if="isDarkMode" />
          <Moon v-else />
          <span>{{ t('nav.commandToggleTheme') }}</span>
        </CommandItem>
        <CommandItem :value="t('nav.commandToggleLocale')" @select="handleToggleLocale">
          <Languages />
          <span>{{ t('nav.commandToggleLocale') }}</span>
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </CommandDialog>
</template>
