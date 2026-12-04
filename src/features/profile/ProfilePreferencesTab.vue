<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Check, Languages, Monitor, Moon, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  THEME_PRESET_VALUES,
  ThemePresetSwatch,
  useThemeToggle,
  type ThemeMode,
  type ThemePreset,
} from '@/components/layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { setAppLocale, type AppLocale } from '@/locales'
import { createEnumSetter } from '@/lib/reactive'

const { t, locale } = useI18n()
const { mode: colorMode, setThemeMode, preset: themePreset, presets: themePresets, setThemePreset } = useThemeToggle()

const themeOptions = computed<readonly { value: ThemeMode; label: string; icon: Component }[]>(() => [
  { value: 'light', label: t('profile.themeLight'), icon: Sun },
  { value: 'dark', label: t('profile.themeDark'), icon: Moon },
  { value: 'auto', label: t('profile.themeSystem'), icon: Monitor },
])

const languageOptions = computed<readonly { value: AppLocale; label: string }[]>(() => [
  { value: 'zh-CN', label: t('profile.languageZh') },
  { value: 'en-US', label: t('profile.languageEn') },
])

const onThemeChange = createEnumSetter<ThemeMode>(['light', 'dark', 'auto'], (next) => {
  setThemeMode(next)
})

const onPresetChange = createEnumSetter<ThemePreset>(THEME_PRESET_VALUES, (next) => {
  setThemePreset(next)
})

const onLocaleChange = createEnumSetter<AppLocale>(['zh-CN', 'en-US'], (next) => {
  setAppLocale(next)
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ t('profile.preferencesTitle') }}</CardTitle>
      <CardDescription>{{ t('profile.preferencesDescription') }}</CardDescription>
    </CardHeader>

    <CardContent class="flex flex-col gap-6">
      <FieldSet>
        <FieldLegend variant="label">{{ t('profile.themeLabel') }}</FieldLegend>
        <FieldDescription>{{ t('profile.themeDescription') }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="colorMode"
          :aria-label="t('profile.themeLabel')"
          class="grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
          @update:model-value="onThemeChange"
        >
          <ToggleGroupItem
            v-for="item in themeOptions"
            :key="item.value"
            :value="item.value"
            class="h-auto w-full justify-between rounded-lg p-3.5 text-left data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
          >
            <span class="flex items-center gap-2.5 font-medium">
              <component :is="item.icon" class="text-muted-foreground" />
              {{ item.label }}
            </span>
            <Check v-if="colorMode === item.value" class="text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>

      <Separator />

      <FieldSet>
        <FieldLegend variant="label">{{ t('profile.themePresetLabel') }}</FieldLegend>
        <FieldDescription>{{ t('profile.themePresetDescription') }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="themePreset"
          :aria-label="t('profile.themePresetLabel')"
          class="grid w-full grid-cols-1 gap-3 sm:grid-cols-2"
          @update:model-value="onPresetChange"
        >
          <ToggleGroupItem
            v-for="item in themePresets"
            :key="item.value"
            :value="item.value"
            :data-theme-preset="item.value"
            class="h-auto w-full justify-between rounded-lg p-3.5 text-left data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
          >
            <span class="flex items-center gap-2.5 font-medium">
              <ThemePresetSwatch :swatches="item.swatches" />
              {{ t(item.labelKey) }}
            </span>
            <Check v-if="themePreset === item.value" class="text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>

      <Separator />

      <FieldSet>
        <FieldLegend variant="label">{{ t('profile.languageLabel') }}</FieldLegend>
        <FieldDescription>{{ t('profile.languageDescription') }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="locale"
          :aria-label="t('profile.languageLabel')"
          class="grid w-full grid-cols-1 gap-3 sm:grid-cols-2"
          @update:model-value="onLocaleChange"
        >
          <ToggleGroupItem
            v-for="item in languageOptions"
            :key="item.value"
            :value="item.value"
            class="h-auto w-full justify-between rounded-lg p-3.5 text-left data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
          >
            <span class="flex items-center gap-2.5 font-medium">
              <Languages class="text-muted-foreground" />
              {{ item.label }}
            </span>
            <Check v-if="locale === item.value" class="text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>
    </CardContent>
  </Card>
</template>
