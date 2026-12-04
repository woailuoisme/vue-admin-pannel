<script setup lang="ts">
import { Check, Languages, Moon, Palette, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { createEnumSetter } from '@/lib/reactive'
import { toggleAppLocale } from '@/locales'
import ThemePresetSwatch from './ThemePresetSwatch.vue'
import { THEME_PRESET_VALUES, useThemeToggle, type ThemePreset } from './useThemeToggle'

const { t, locale } = useI18n()
const { isDark, toggleTheme, preset, presets, setThemePreset } = useThemeToggle()

const onPresetChange = createEnumSetter<ThemePreset>(THEME_PRESET_VALUES, (next) => {
  setThemePreset(next)
})
</script>

<template>
  <div class="flex items-center gap-2">
    <SafeTooltip :content="t('actions.switchLocale')">
      <Button type="button" variant="ghost" size="sm" :aria-label="t('actions.switchLocale')" @click="toggleAppLocale">
        <Languages data-icon="inline-start" />
        {{ locale === 'zh-CN' ? 'EN' : '中文' }}
      </Button>
    </SafeTooltip>

    <Popover>
      <PopoverTrigger as-child>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-test="theme-preset-trigger"
          :aria-label="t('theme.switchPreset')"
        >
          <Palette />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" class="w-80 p-3">
        <PopoverHeader>
          <PopoverTitle class="text-xs font-medium text-muted-foreground">
            {{ t('theme.presetLabel') }}
          </PopoverTitle>
        </PopoverHeader>

        <Separator />

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="2"
          :model-value="preset"
          :aria-label="t('theme.presetLabel')"
          class="grid w-full grid-cols-2 gap-2"
          @update:model-value="onPresetChange"
        >
          <ToggleGroupItem
            v-for="item in presets"
            :key="item.value"
            :value="item.value"
            :data-theme-option="item.value"
            class="h-auto w-full justify-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
          >
            <ThemePresetSwatch :swatches="item.swatches" />
            <span class="min-w-0 flex-1 truncate">{{ t(item.labelKey) }}</span>
            <Check v-if="preset === item.value" class="shrink-0 text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </PopoverContent>
    </Popover>

    <SafeTooltip :content="isDark ? t('actions.lightMode') : t('actions.darkMode')">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="isDark ? t('actions.lightMode') : t('actions.darkMode')"
        @click="toggleTheme"
      >
        <Sun v-if="isDark" />
        <Moon v-else />
      </Button>
    </SafeTooltip>
  </div>
</template>
