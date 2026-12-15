import { defineComponent, effectScope, nextTick, reactive, shallowRef } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChartConfig } from '@/components/ui/chart'
import {
  clearChartTooltipCache,
  createChartTooltipTemplate,
  exportChartDataToXlsx,
  parsePollingIntervalMs,
  resolveStatsGridClass,
  useContainerBreakpoints,
  useSeriesVisibility,
  useWidgetFilters,
  useWidgetPolling,
  type WidgetFilterField,
  type WidgetFilterValues,
} from '@/components/widget'

describe('Widget Composables & Pure Utilities', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('parses polling intervals and computes responsive stats grid classes', () => {
    expect(parsePollingIntervalMs(5000)).toBe(5000)
    expect(parsePollingIntervalMs('10s')).toBe(10_000)
    expect(parsePollingIntervalMs('1.5m')).toBe(90_000)
    expect(parsePollingIntervalMs(null)).toBeNull()
    expect(parsePollingIntervalMs('invalid')).toBeNull()

    expect(resolveStatsGridClass(3)).toContain('lg:grid-cols-3')
    expect(resolveStatsGridClass({ default: 1, sm: 2, lg: 4, xl: 6 })).toBe(
      'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6',
    )
  })

  it('runs polling timer, pauses/resumes, and cleans up on unmount', async () => {
    vi.useFakeTimers()
    const refreshSpy = vi.fn<() => Promise<void>>(async () => {})
    let pollingApi!: ReturnType<typeof useWidgetPolling>

    const Host = defineComponent({
      setup() {
        pollingApi = useWidgetPolling({
          interval: '5s',
          onRefresh: refreshSpy,
        })
        return () => null
      },
    })

    const wrapper = mount(Host)

    await vi.advanceTimersByTimeAsync(5000)
    expect(refreshSpy).toHaveBeenCalledTimes(1)

    pollingApi.togglePause()
    expect(pollingApi.isPaused.value).toBe(true)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refreshSpy).toHaveBeenCalledTimes(1)

    pollingApi.togglePause()
    await vi.advanceTimersByTimeAsync(5000)
    expect(refreshSpy).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refreshSpy).toHaveBeenCalledTimes(2)
  })

  it('manages deferred filter draft, apply, reset, and activeFilterCount', () => {
    const appliedHistory: WidgetFilterValues[] = []
    const modelVal = shallowRef<WidgetFilterValues>({ region: 'all', compare: false })
    const fields: WidgetFilterField[] = [
      {
        key: 'region',
        kind: 'select',
        label: 'Region',
        defaultValue: 'all',
        options: [
          { label: 'All', value: 'all' },
          { label: 'East', value: 'east' },
        ],
      },
      {
        key: 'compare',
        kind: 'switch',
        label: 'Compare',
        defaultValue: false,
      },
    ]

    const scope = effectScope()
    try {
      const filterState = scope.run(() =>
        useWidgetFilters({
          fields: () => fields,
          modelValue: () => modelVal.value,
          deferred: () => true,
          onApply: (next) => {
            modelVal.value = next
            appliedHistory.push(next)
          },
        }),
      )!

      expect(filterState.activeFilterCount.value).toBe(0)
      filterState.setFieldValue('region', 'east')
      expect(appliedHistory).toHaveLength(0)
      expect(filterState.isDirty.value).toBe(true)

      filterState.applyDraft()
      expect(appliedHistory).toHaveLength(1)
      expect(appliedHistory[0]).toEqual({ region: 'east', compare: false })
      expect(filterState.activeFilterCount.value).toBe(1)

      filterState.resetAll()
      expect(filterState.activeFilterCount.value).toBe(0)
      expect(modelVal.value).toEqual({ region: 'all', compare: false })
    } finally {
      scope.stop()
    }
  })

  it('toggles multi-series visibility, tracks adaptive tick density, and exports XLSX', async () => {
    const vis = useSeriesVisibility(() => ['revenue', 'cost', 'profit'])
    expect(vis.visibleKeys.value).toEqual(['revenue', 'cost', 'profit'])

    vis.toggleKey('cost')
    expect(vis.isHidden('cost')).toBe(true)
    expect(vis.visibleKeys.value).toEqual(['revenue', 'profit'])

    vis.resetVisibility()
    expect(vis.visibleKeys.value).toHaveLength(3)

    let bp!: ReturnType<typeof useContainerBreakpoints>
    const Host = defineComponent({
      setup() {
        const el = shallowRef<HTMLElement | null>(document.createElement('div'))
        bp = useContainerBreakpoints(el)
        return () => null
      },
    })
    const hostWrapper = mount(Host)
    bp.containerWidth.value = 300
    expect(bp.isCompact.value).toBe(true)
    expect(bp.maxXTicks.value).toBe(4)
    expect(bp.shouldShowTick(0, 12)).toBe(true)
    expect(bp.shouldShowTick(1, 12)).toBe(false)
    expect(bp.shouldShowTick(11, 12)).toBe(true)
    hostWrapper.unmount()

    const originalCreateObjectUrl = URL.createObjectURL
    const originalRevokeObjectUrl = URL.revokeObjectURL
    URL.createObjectURL = vi.fn<() => string>(() => 'blob:mock-xlsx')
    URL.revokeObjectURL = vi.fn<() => void>()
    try {
      const ok = await exportChartDataToXlsx('sales', [{ month: 'Jan', revenue: 1200 }], 'month', ['revenue'], {
        revenue: { label: 'Revenue', color: '#000' },
      })
      expect(ok).toBe(true)
    } finally {
      URL.createObjectURL = originalCreateObjectUrl
      URL.revokeObjectURL = originalRevokeObjectUrl
    }
  })

  it('deep-syncs reactive modelValue mutations and validates options in useWidgetFilters', async () => {
    const modelVal = reactive<WidgetFilterValues>({ region: 'all', compare: false })
    const fields: WidgetFilterField[] = [
      {
        key: 'region',
        kind: 'select',
        label: 'Region',
        defaultValue: 'all',
        options: [
          { label: 'All', value: 'all' },
          { label: 'East', value: 'east' },
        ],
      },
      {
        key: 'compare',
        kind: 'switch',
        label: 'Compare',
        defaultValue: false,
      },
    ]

    const scope = effectScope()
    try {
      const filterState = scope.run(() =>
        useWidgetFilters({
          fields: () => fields,
          modelValue: () => modelVal,
          deferred: () => true,
          onApply: (next) => Object.assign(modelVal, next),
        }),
      )!

      // Mutating property in place triggers deep watch sync
      modelVal.region = 'east'
      await nextTick()
      expect(filterState.draft.value.region).toBe('east')
      expect(filterState.activeFilterCount.value).toBe(1)

      // Invalid option value falls back to field defaultValue
      modelVal.region = 'unknown-region'
      await nextTick()
      expect(filterState.draft.value.region).toBe('all')
      expect(filterState.activeFilterCount.value).toBe(0)
    } finally {
      scope.stop()
    }
  })

  it('isolates tooltip cache by resolved label and dynamic config without mutating base config', () => {
    clearChartTooltipCache()
    const baseConfig: ChartConfig = {}
    const DummyContent = defineComponent({
      props: ['config', 'payload', 'x', 'labelFormatter'],
      template:
        '<div data-test="tip">{{ labelFormatter ? labelFormatter(x) : x }}:{{ JSON.stringify(payload) }}:{{ JSON.stringify(config) }}</div>',
    })

    const tpl = createChartTooltipTemplate(baseConfig, DummyContent, {
      instanceId: 'test-tpl',
      labelFormatter: (_x, datum) => String(datum?.title ?? ''),
      resolveConfig: (_raw, extracted, cfg) => ({
        ...cfg,
        series: { label: String(extracted.title ?? '') },
      }),
      transformPayload: () => ({ series: '10' }),
    })

    const htmlA = tpl!({ title: 'Node A' }, 0)
    const htmlB = tpl!({ title: 'Node B' }, 0)

    expect(htmlA).toContain('Node A')
    expect(htmlA).not.toContain('Node B')
    expect(htmlB).toContain('Node B')
    expect(htmlB).not.toContain('Node A')
    expect(Object.keys(baseConfig)).toEqual([])
  })
})
