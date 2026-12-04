<script setup lang="ts">
import { computed, useId } from 'vue'
import { Layers, LocateFixed, Palette, Ruler, Search, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { createEnumSetter } from '@/lib/reactive'
import type { LngLatTuple, MapLayerToggleItem, MapThemePreset } from './types'
import { tryUseMapContext } from './useMapContext'

export interface MapToolbarHudProps {
  showSearch?: boolean
  searchPlaceholder?: string
  showStylePicker?: boolean
  showMeasure?: boolean
  showFitBounds?: boolean
  fitTargets?: readonly LngLatTuple[]
  layers?: readonly MapLayerToggleItem[]
  class?: string
}

const search = defineModel<string>('search', { default: '' })

const {
  showSearch = false,
  searchPlaceholder = undefined,
  showStylePicker = true,
  showMeasure = true,
  showFitBounds = true,
  fitTargets = [],
  layers = [],
  class: className = undefined,
} = defineProps<MapToolbarHudProps>()

const emit = defineEmits<{
  toggleLayer: [id: string, visible: boolean]
  fit: []
  presetChange: [preset: MapThemePreset]
}>()

const { t } = useI18n()
const layerSwitchPrefix = useId()
const mapContext = tryUseMapContext()

const THEME_PRESETS: readonly MapThemePreset[] = ['auto', 'positron', 'dark-matter', 'voyager', 'osm-raster']

const currentPreset = computed(() => mapContext?.activePreset.value ?? 'auto')
const isMeasuring = computed(() => mapContext?.measuring.value ?? false)
const visibleLayerCount = computed(() => layers.filter((l) => l.visible).length)

const selectPreset = createEnumSetter(THEME_PRESETS, (target) => {
  mapContext?.setPreset(target)
  emit('presetChange', target)
})

function handleFitClick() {
  if (mapContext && fitTargets.length > 0) {
    mapContext.fitPoints(fitTargets)
  }
  emit('fit')
}
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-wrap items-center gap-1.5 rounded-lg border bg-popover/90 p-1.5 text-popover-foreground shadow-md backdrop-blur-md',
        className,
      )
    "
    data-slot="map-toolbar-hud"
  >
    <!-- 可选搜索输入框：在宽容器内展开 -->
    <InputGroup v-if="showSearch" class="h-8 w-40 bg-background/90 @[560px]:w-52">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        :model-value="search"
        :placeholder="searchPlaceholder ?? t('map.searchPlaceholder')"
        class="h-8 text-xs"
        @update:model-value="(val: string | number) => (search = String(val))"
      />
      <InputGroupAddon v-if="search" align="inline-end">
        <InputGroupButton size="icon-xs" :aria-label="t('map.clear')" @click="search = ''">
          <X />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>

    <!-- 一键拟合视野 -->
    <SafeTooltip v-if="showFitBounds" :content="t('map.fitBounds')">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        class="px-2 text-xs"
        :aria-label="t('map.fitBounds')"
        @click="handleFitClick"
      >
        <LocateFixed data-icon="inline-start" />
        <span class="hidden @[520px]:inline">{{ t('map.fitBounds') }}</span>
      </Button>
    </SafeTooltip>

    <!-- 交互测距 -->
    <SafeTooltip v-if="showMeasure && mapContext" :content="t('map.measure')">
      <Button
        type="button"
        size="sm"
        :variant="isMeasuring ? 'secondary' : 'ghost'"
        class="px-2 text-xs"
        :aria-label="t('map.measure')"
        @click="mapContext.toggleMeasure()"
      >
        <Ruler data-icon="inline-start" />
        <span class="hidden @[600px]:inline">{{ t('map.measure') }}</span>
      </Button>
    </SafeTooltip>

    <!-- 图层管理开关 -->
    <Popover v-if="layers.length > 0">
      <PopoverTrigger as-child>
        <Button type="button" size="sm" variant="ghost" class="px-2 text-xs">
          <Layers data-icon="inline-start" />
          <span class="hidden @[560px]:inline">{{ t('map.layers') }}</span>
          <Badge variant="secondary">
            {{ visibleLayerCount }}
          </Badge>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" class="w-56 p-3">
        <div class="flex flex-col gap-2.5">
          <p class="text-xs font-semibold text-muted-foreground">{{ t('map.layerControl') }}</p>
          <Field
            v-for="layer in layers"
            :key="layer.id"
            orientation="horizontal"
            class="items-center justify-between gap-2"
          >
            <FieldLabel
              :for="`${layerSwitchPrefix}-${layer.id}`"
              class="flex min-w-0 cursor-pointer items-center gap-2"
            >
              <span
                v-if="layer.color"
                class="size-2.5 shrink-0 rounded-full"
                :style="{ backgroundColor: layer.color }"
              />
              <span class="truncate text-xs font-medium">{{ layer.label }}</span>
              <span v-if="layer.count !== undefined" class="text-[11px] text-muted-foreground tabular-nums">
                ({{ layer.count }})
              </span>
            </FieldLabel>
            <Switch
              :id="`${layerSwitchPrefix}-${layer.id}`"
              :model-value="layer.visible"
              @update:model-value="(val) => emit('toggleLayer', layer.id, Boolean(val))"
            />
          </Field>
        </div>
      </PopoverContent>
    </Popover>

    <!-- 底图主题切换 -->
    <Popover v-if="showStylePicker">
      <PopoverTrigger as-child>
        <Button type="button" size="sm" variant="ghost" class="px-2 text-xs">
          <Palette data-icon="inline-start" />
          <span class="hidden @[640px]:inline">{{ t(`map.presets.${currentPreset}`) }}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" class="w-44 p-1.5">
        <div class="flex flex-col gap-1">
          <p class="px-2 py-1 text-xs font-medium text-muted-foreground">
            {{ t('map.basemapStyle') }}
          </p>
          <ToggleGroup
            type="single"
            size="sm"
            :model-value="currentPreset"
            class="w-full flex-col items-stretch gap-0.5"
            @update:model-value="selectPreset"
          >
            <ToggleGroupItem
              v-for="preset in THEME_PRESETS"
              :key="preset"
              :value="preset"
              class="w-full justify-start px-2 text-xs font-normal"
            >
              {{ t(`map.presets.${preset}`) }}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </PopoverContent>
    </Popover>

    <slot></slot>
  </div>
</template>
