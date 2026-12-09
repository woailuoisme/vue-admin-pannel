<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Check, Languages, Monitor, Moon, Sun } from '@lucide/vue'
import { ThemePresetSwatch } from '@/components/layout'
import { THEME_PRESET_VALUES, useThemeToggle, type ThemeMode, type ThemePreset } from '@/composables/useThemeToggle'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { currentLocale, setAppLocale, type AppLocale } from '@/locales'
import { createEnumSetter } from '@/lib/reactive'
import { m } from '@/paraglide/messages'

const { mode: colorMode, setThemeMode, preset: themePreset, presets: themePresets, setThemePreset } = useThemeToggle()

const themeOptions = computed<readonly { value: ThemeMode; label: string; icon: Component }[]>(() => [
  { value: 'light', label: m.profile_theme_light(), icon: Sun },
  { value: 'dark', label: m.profile_theme_dark(), icon: Moon },
  { value: 'auto', label: m.profile_theme_system(), icon: Monitor },
])

const languageOptions = computed<readonly { value: AppLocale; label: string }[]>(() => [
  { value: 'zh-CN', label: m.profile_language_zh() },
  { value: 'en-US', label: m.profile_language_en() },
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
      <CardTitle>{{ m.profile_preferences_title() }}</CardTitle>
      <CardDescription>{{ m.profile_preferences_description() }}</CardDescription>
    </CardHeader>

    <CardContent class="flex flex-col gap-6">
      <FieldSet>
        <FieldLegend variant="label">{{ m.profile_theme_label() }}</FieldLegend>
        <FieldDescription>{{ m.profile_theme_description() }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="colorMode"
          :aria-label="m.profile_theme_label()"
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
        <FieldLegend variant="label">{{ m.profile_theme_preset_label() }}</FieldLegend>
        <FieldDescription>{{ m.profile_theme_preset_description() }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="themePreset"
          :aria-label="m.profile_theme_preset_label()"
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
              {{ item.label() }}
            </span>
            <Check v-if="themePreset === item.value" class="text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>

      <Separator />

      <FieldSet>
        <FieldLegend variant="label">{{ m.profile_language_label() }}</FieldLegend>
        <FieldDescription>{{ m.profile_language_description() }}</FieldDescription>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="currentLocale"
          :aria-label="m.profile_language_label()"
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
            <Check v-if="currentLocale === item.value" class="text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>
    </CardContent>
  </Card>
</template>
