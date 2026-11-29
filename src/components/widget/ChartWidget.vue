<script setup lang="ts" generic="TDatum extends object">
import { computed, useTemplateRef } from 'vue'
import { BarChart3, Download, ImageDown, Pause, Play, RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import type { ChartConfig } from '@/components/ui/chart'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from 'cn'
import WidgetCard from './WidgetCard.vue'
import ChartRadialCanvas from './components/ChartRadialCanvas.vue'
import ChartSeriesLegend, { type LegendSeriesEntry } from './components/ChartSeriesLegend.vue'
import ChartXyCanvas from './components/ChartXyCanvas.vue'
import WidgetFilterPopover from './components/WidgetFilterPopover.vue'
import { useContainerBreakpoints } from './composables/useContainerBreakpoints'
import { useSeriesVisibility } from './composables/useSeriesVisibility'
import { useWidgetPolling } from './composables/useWidgetPolling'
import type {
  ChartCurveMode,
  ChartReferenceLineConfig,
  ChartWidgetFilterOption,
  ChartWidgetSelectPayload,
  ChartWidgetType,
  WidgetFilterField,
  WidgetFilterValues,
} from './types'
import {
  exportChartDataToCsv,
  exportChartSvg,
  isRadialChartType,
  resolveChartConfigColor,
} from './utils'

const activeFilter = defineModel<string>('filter', { default: '' })
const filterValues = defineModel<WidgetFilterValues>('filterValues', { default: () => ({}) })

const {
  title,
  description = undefined,
  type,
  data,
  config,
  labelKey,
  valueKey,
  seriesKeys = undefined,
  curveType = 'monotone',
  referenceLine = undefined,
  xTickFormat = undefined,
  yTickFormat = undefined,
  centralLabel = undefined,
  centralSubLabel = undefined,
  filters = undefined,
  filterFields = undefined,
  deferredFilters = false,
  showLegend = undefined,
  pollingInterval = null,
  onRefresh = undefined,
  pausable = true,
  exportable = false,
  svgExportable = false,
  exportFilename = undefined,
  loading = false,
  error = null,
  heightClass = 'h-64',
  maxHeight = undefined,
  emptyTitle = undefined,
} = defineProps<{
  title: string
  description?: string
  type: ChartWidgetType
  data: readonly TDatum[]
  config: ChartConfig
  labelKey: keyof TDatum & string
  valueKey: keyof TDatum & string
  seriesKeys?: readonly (keyof TDatum & string)[]
  curveType?: ChartCurveMode
  referenceLine?: ChartReferenceLineConfig
  xTickFormat?: (index: number, datum?: TDatum) => string
  yTickFormat?: (value: number) => string
  centralLabel?: string
  centralSubLabel?: string
  filters?: readonly ChartWidgetFilterOption[]
  filterFields?: readonly WidgetFilterField[]
  deferredFilters?: boolean
  showLegend?: boolean
  pollingInterval?: number | string | null
  onRefresh?: () => Promise<void> | void
  pausable?: boolean
  exportable?: boolean
  svgExportable?: boolean
  exportFilename?: string
  loading?: boolean
  error?: string | Error | null
  heightClass?: string
  maxHeight?: string
  emptyTitle?: string
}>()

const emit = defineEmits<{
  retry: []
  select: [payload: ChartWidgetSelectPayload<TDatum>]
}>()

const { t } = useI18n()

const containerEl = useTemplateRef<HTMLElement>('chartHostRef')
const { shouldShowTick } = useContainerBreakpoints(containerEl)

const allSeriesKeys = computed<readonly string[]>(() =>
  seriesKeys?.length ? seriesKeys : [valueKey],
)

const visibility = useSeriesVisibility(allSeriesKeys)
const polling = useWidgetPolling({
  interval: () => pollingInterval,
  onRefresh,
})

const isRadial = computed(() => isRadialChartType(type))
const xyType = computed(() =>
  isRadialChartType(type) ? 'bar' : (type as Exclude<ChartWidgetType, 'donut' | 'pie'>),
)

const legendItems = computed<LegendSeriesEntry[]>(() =>
  allSeriesKeys.value.map((key, idx) => {
    const entry = config[key]
    const label = typeof entry?.label === 'string' && entry.label ? entry.label : key
    return {
      key,
      label,
      color: resolveChartConfigColor(config, key, idx),
    }
  }),
)

const shouldRenderLegend = computed(() => {
  if (isRadial.value) return false
  if (showLegend !== undefined) return showLegend
  return allSeriesKeys.value.length > 1
})

const hasNoVisibleSeries = computed(
  () => !isRadial.value && visibility.visibleKeys.value.length === 0,
)

const activeError = computed(() => error ?? polling.error.value)
const skeletonClass = computed(() => cn('w-full rounded-lg', heightClass))

function handleExportCsv() {
  exportChartDataToCsv(
    exportFilename || title,
    data,
    labelKey,
    visibility.visibleKeys.value.length ? visibility.visibleKeys.value : allSeriesKeys.value,
    config,
  )
}

function handleExportSvg() {
  exportChartSvg(exportFilename || title, containerEl.value)
}

function handleRetry() {
  if (onRefresh) {
    void polling.triggerRefresh()
  }
  emit('retry')
}
</script>

<template>
  <div ref="chartHostRef">
    <WidgetCard
      :title="title"
      :description="description"
      :loading="loading"
      :error="activeError"
      :empty="data.length === 0"
      :empty-icon="BarChart3"
      :empty-title="emptyTitle || t('table.emptyTitle')"
      :empty-description="t('widget.noChartData')"
      :skeleton-class="skeletonClass"
      @retry="handleRetry"
    >
      <template #actions>
        <slot name="actions" />

        <WidgetFilterPopover
          v-if="filterFields?.length || $slots['filters-form']"
          v-model="filterValues"
          :fields="filterFields"
          :deferred="deferredFilters"
        >
          <template v-if="$slots['filters-form']" #filters-form="slotProps">
            <slot name="filters-form" v-bind="slotProps" />
          </template>
        </WidgetFilterPopover>

        <Select
          v-if="filters?.length"
          :model-value="activeFilter || filters[0]?.value"
          @update:model-value="(val) => (activeFilter = String(val))"
        >
          <SelectTrigger class="h-8 w-32 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem v-for="f in filters" :key="f.value" :value="f.value">
                {{ f.label }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <Button
          v-if="polling.isEnabled.value && pausable"
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="
            polling.isPaused.value ? t('widget.resumePolling') : t('widget.pausePolling')
          "
          @click="polling.togglePause"
        >
          <Play v-if="polling.isPaused.value" />
          <Pause v-else />
        </Button>

        <Button
          v-if="onRefresh"
          type="button"
          variant="ghost"
          size="icon-xs"
          :disabled="polling.isRefreshing.value"
          :aria-label="t('widget.refresh')"
          @click="polling.triggerRefresh"
        >
          <RefreshCw :class="cn(polling.isRefreshing.value && 'animate-spin')" />
        </Button>

        <Button
          v-if="svgExportable && data.length > 0"
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="t('widget.exportSvg')"
          @click="handleExportSvg"
        >
          <ImageDown />
        </Button>

        <Button
          v-if="exportable && data.length > 0"
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="t('widget.exportCsv')"
          @click="handleExportCsv"
        >
          <Download />
        </Button>
      </template>

      <EmptyState
        v-if="hasNoVisibleSeries"
        :title="t('widget.noVisibleSeries')"
        :actions="[
          {
            key: 'reset-series',
            label: t('widget.resetSeries'),
            variant: 'outline',
            onClick: visibility.resetVisibility,
          },
        ]"
        class="border-0 py-8"
      />

      <template v-else>
        <ChartRadialCanvas
          v-if="isRadial"
          :mode="type === 'pie' ? 'pie' : 'donut'"
          :data="data"
          :config="config"
          :label-key="labelKey"
          :value-key="valueKey"
          :central-label="centralLabel"
          :central-sub-label="centralSubLabel"
          :y-tick-format="yTickFormat"
          :height-class="heightClass"
          :max-height="maxHeight"
          @select="(payload) => emit('select', payload)"
        />

        <ChartXyCanvas
          v-else
          :type="xyType"
          :data="data"
          :config="config"
          :label-key="labelKey"
          :visible-keys="visibility.visibleKeys.value"
          :all-keys="allSeriesKeys"
          :hovered-key="visibility.hoveredKey.value"
          :curve-type="curveType"
          :reference-line="referenceLine"
          :x-tick-format="xTickFormat"
          :y-tick-format="yTickFormat"
          :should-show-tick="shouldShowTick"
          :height-class="heightClass"
          :max-height="maxHeight"
          @select="(payload) => emit('select', payload)"
        />

        <ChartSeriesLegend
          v-if="shouldRenderLegend"
          :items="legendItems"
          :hidden-keys="visibility.hiddenKeys.value"
          :hovered-key="visibility.hoveredKey.value"
          @toggle="visibility.toggleKey"
          @hover="visibility.setHovered"
        />
      </template>
    </WidgetCard>
  </div>
</template>
