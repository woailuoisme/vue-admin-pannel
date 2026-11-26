<script setup lang="ts">
import { computed } from 'vue'
import { Layers, LocateFixed, Palette, Ruler, Search, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import type { LngLatTuple, MapLayerToggleItem, MapThemePreset } from './types'
import { tryUseMapContext } from './useMapContext'

export interface MapToolbarHudProps {
  search?: string
  showSearch?: boolean
  searchPlaceholder?: string
  showStylePicker?: boolean
  showMeasure?: boolean
  showFitBounds?: boolean
  fitTargets?: readonly LngLatTuple[]
  layers?: readonly MapLayerToggleItem[]
  class?: string
}

const props = withDefaults(defineProps<MapToolbarHudProps>(), {
  search: '',
  showSearch: false,
  showStylePicker: true,
  showMeasure: true,
  showFitBounds: true,
  fitTargets: () => [],
  layers: () => [],
})

const emit = defineEmits<{
  'update:search': [value: string]
  toggleLayer: [id: string, visible: boolean]
  fit: []
  presetChange: [preset: MapThemePreset]
}>()

const { t } = useI18n()
const mapContext = tryUseMapContext()

const THEME_PRESETS: readonly MapThemePreset[] = [
  'auto',
  'positron',
  'dark-matter',
  'voyager',
  'osm-raster',
]

const currentPreset = computed(() => mapContext?.activePreset.value ?? 'auto')
const isMeasuring = computed(() => mapContext?.measuring.value ?? false)
const visibleLayerCount = computed(() => props.layers.filter((l) => l.visible).length)

function selectPreset(preset: MapThemePreset) {
  if (mapContext) {
    mapContext.activePreset.value = preset
  }
  emit('presetChange', preset)
}

function handleFitClick() {
  if (mapContext && props.fitTargets.length > 0) {
    mapContext.fitPoints(props.fitTargets)
  }
  emit('fit')
}
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-wrap items-center gap-1.5 rounded-lg border bg-popover/90 p-1.5 text-popover-foreground shadow-md backdrop-blur-md',
        props.class,
      )
    "
    data-slot="map-toolbar-hud"
  >
    <!-- 可选搜索输入框：在宽容器内展开 -->
    <InputGroup v-if="props.showSearch" class="h-8 w-40 bg-background/90 @[560px]:w-52">
      <InputGroupAddon>
        <Search class="size-3.5 text-muted-foreground" />
      </InputGroupAddon>
      <InputGroupInput
        :model-value="props.search"
        :placeholder="props.searchPlaceholder ?? t('map.searchPlaceholder')"
        class="h-8 text-xs"
        @update:model-value="(val: string | number) => emit('update:search', String(val))"
      />
      <InputGroupButton
        v-if="props.search"
        size="icon-xs"
        :aria-label="t('map.clear')"
        @click="emit('update:search', '')"
      >
        <X />
      </InputGroupButton>
    </InputGroup>

    <!-- 一键拟合视野 -->
    <Button
      v-if="props.showFitBounds"
      type="button"
      size="sm"
      variant="ghost"
      class="h-8 px-2 text-xs"
      :title="t('map.fitBounds')"
      @click="handleFitClick"
    >
      <LocateFixed data-icon="inline-start" />
      <span class="hidden @[520px]:inline">{{ t('map.fitBounds') }}</span>
    </Button>

    <!-- 交互测距 -->
    <Button
      v-if="props.showMeasure && mapContext"
      type="button"
      size="sm"
      :variant="isMeasuring ? 'secondary' : 'ghost'"
      class="h-8 px-2 text-xs"
      :title="t('map.measure')"
      @click="mapContext.toggleMeasure()"
    >
      <Ruler data-icon="inline-start" />
      <span class="hidden @[600px]:inline">{{ t('map.measure') }}</span>
    </Button>

    <!-- 图层管理开关 -->
    <Popover v-if="props.layers.length > 0">
      <PopoverTrigger as-child>
        <Button type="button" size="sm" variant="ghost" class="h-8 px-2 text-xs">
          <Layers data-icon="inline-start" />
          <span class="hidden @[560px]:inline">{{ t('map.layers') }}</span>
          <Badge variant="secondary" class="ml-0.5 px-1 py-0 text-[10px]">
            {{ visibleLayerCount }}
          </Badge>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" class="w-56 p-3">
        <div class="flex flex-col gap-2.5">
          <p class="text-xs font-semibold text-muted-foreground">{{ t('map.layerControl') }}</p>
          <div
            v-for="layer in props.layers"
            :key="layer.id"
            class="flex items-center justify-between gap-2"
          >
            <div class="flex min-w-0 items-center gap-2">
              <span
                v-if="layer.color"
                class="size-2.5 shrink-0 rounded-full"
                :style="{ backgroundColor: layer.color }"
              />
              <span class="truncate text-xs font-medium">{{ layer.label }}</span>
              <span
                v-if="layer.count !== undefined"
                class="text-[11px] text-muted-foreground tabular-nums"
              >
                ({{ layer.count }})
              </span>
            </div>
            <Switch
              :model-value="layer.visible"
              @update:model-value="(val) => emit('toggleLayer', layer.id, Boolean(val))"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>

    <!-- 底图主题切换 -->
    <Popover v-if="props.showStylePicker">
      <PopoverTrigger as-child>
        <Button type="button" size="sm" variant="ghost" class="h-8 px-2 text-xs">
          <Palette data-icon="inline-start" />
          <span class="hidden @[640px]:inline">{{ t(`map.presets.${currentPreset}`) }}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" class="w-44 p-1.5">
        <div class="flex flex-col gap-0.5">
          <p class="px-2 py-1 text-[11px] font-medium text-muted-foreground">
            {{ t('map.basemapStyle') }}
          </p>
          <Button
            v-for="preset in THEME_PRESETS"
            :key="preset"
            type="button"
            size="sm"
            :variant="currentPreset === preset ? 'secondary' : 'ghost'"
            class="h-7 justify-start px-2 text-xs font-normal"
            @click="selectPreset(preset)"
          >
            {{ t(`map.presets.${preset}`) }}
          </Button>
        </div>
      </PopoverContent>
    </Popover>

    <slot></slot>
  </div>
</template>
