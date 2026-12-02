import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { Activity, DollarSign, TrendingUp } from '@lucide/vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CodeEntry,
  ColorEntry,
  CustomEntry,
  Grid,
  IconEntry,
  ImageEntry,
  Infolist,
  KeyValueEntry,
  RepeatableEntry,
  Section,
  Tab,
  Tabs,
  TextEntry,
  type InfolistNodeInput,
} from '@/components/infolist'
import {
  ChartWidget,
  exportChartSvg,
  Stat,
  StatsOverviewWidget,
  WidgetCard,
  type ChartWidgetType,
  type WidgetFilterField,
} from '@/components/widget'
import { i18n } from '@/locales'

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
    ],
  })
}

describe('Infolist & Widgets (StatsOverviewWidget, StatCard, ChartWidget)', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
  })

  it('renders Infolist entry types including nested path, badge, money, repeatable table & code block', async () => {
    const router = createTestRouter()

    const record: Record<string, unknown> = {
      orderNo: 'ORD-2026-001',
      status: 'paid',
      amountCents: 12800,
      verified: true,
      brandColor: '#3b82f6',
      avatar: '',
      customer: { name: '张三' },
      metadata: { source: 'web', channel: 'direct' },
      payload: '{"ok":true}',
      lines: [
        { id: 'l1', title: '机械键盘', qty: 2 },
        { id: 'l2', title: '鼠标垫', qty: 1 },
      ],
    }

    const schema: InfolistNodeInput[] = [
      Section.make('订单概况')
        .columns(2)
        .schema([
          TextEntry.make('orderNo').label('订单号').mono().copyable(),
          TextEntry.make('customer.name').label('客户'),
          TextEntry.make('status')
            .label('状态')
            .statusDot('success')
            .badge({ variant: 'default', label: () => '已支付' }),
          TextEntry.make('amountCents').label('金额').money(),
          IconEntry.make('verified').label('核验').boolean(),
          ColorEntry.make('brandColor').label('主题色'),
          ImageEntry.make('avatar').label('头像').fallback('Z').circular(),
          CustomEntry.make('_custom')
            .label('自定义标记')
            .render(() => h('span', { class: 'custom-chip' }, 'VIP-ONLY')),
        ]),
      Grid.make(1).schema([
        KeyValueEntry.make('metadata').label('扩展键值'),
        CodeEntry.make('payload').label('回调报文').language('json'),
        RepeatableEntry.make('lines')
          .label('商品明细')
          .layout('table')
          .schema([TextEntry.make('title').label('商品名'), TextEntry.make('qty').label('数量').numeric()]),
      ]),
      Tabs.make().tabs([
        Tab.make('cards')
          .label('卡片模式')
          .schema([
            RepeatableEntry.make('lines')
              .label('明细卡片')
              .layout('cards')
              .schema([TextEntry.make('title').label('商品')]),
          ]),
      ]),
    ]

    const Host = defineComponent({
      components: { Infolist },
      setup() {
        return { record, schema }
      },
      template: '<Infolist :record="record" :schema="schema" :columns="2" />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n, router] },
    })

    await vi.dynamicImportSettled()
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('订单概况')
    expect(text).toContain('ORD-2026-001')
    expect(text).toContain('张三')
    expect(text).toContain('已支付')
    expect(text).toContain('128.00')
    expect(text).toContain('#3b82f6')
    expect(text).toContain('VIP-ONLY')
    expect(text).toContain('source')
    expect(text).toContain('direct')
    expect(text).toContain('机械键盘')
    expect(text).toContain('{"ok":true}')
    wrapper.unmount()
  })

  it('renders StatsOverviewWidget heading, placeholder, progress, bar/area sparklines, and keyboard navigation', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()
    const pushSpy = vi.spyOn(router, 'push')

    const stats: Stat[] = [
      Stat.make('总营收', '¥9,900.00')
        .key('rev')
        .badge('本月', 'outline')
        .delta(14.5, 'vs 上期')
        .icon(DollarSign)
        .chart(
          [
            { value: 10, label: '05/01' },
            { value: 20, label: '05/02' },
            { value: 35, label: '05/03' },
          ],
          'area',
        )
        .progress(68, 100, '月度目标')
        .to('/orders'),
      Stat.make('订单数', 42)
        .key('orders')
        .delta(-3.2)
        .icon(Activity, 'start')
        .chart([4, 8, 6, 12], 'bar')
        .description('较上周小幅波动')
        .descriptionIcon(TrendingUp, 'after'),
      Stat.make('评分', 4.5).key('rating'),
      Stat.make('退款额', null).key('blank').placeholder('暂无记录'),
    ]

    const wrapper = mount(StatsOverviewWidget, {
      props: {
        heading: '实时指标',
        description: '自动同步核心业务指标',
        stats,
        columns: { default: 1, sm: 2, lg: 3 },
        loading: false,
      },
      global: { plugins: [i18n, router] },
    })

    expect(wrapper.text()).toContain('实时指标')
    expect(wrapper.text()).toContain('自动同步核心业务指标')
    expect(wrapper.text()).toContain('总营收')
    expect(wrapper.text()).toContain('+14.5%')
    expect(wrapper.text()).toContain('vs 上期')
    expect(wrapper.text()).toContain('68%')
    expect(wrapper.text()).toContain('-3.2%')
    expect(wrapper.text()).toContain('暂无记录')
    expect(wrapper.text()).toContain('42')
    expect(wrapper.text()).toContain('4.5')
    expect(wrapper.find('svg polyline').exists()).toBe(true)
    expect(wrapper.findAll('svg rect')).toHaveLength(4)

    const cardTrigger = wrapper.find('button[data-slot="stat-card-trigger"]')
    expect(cardTrigger.exists()).toBe(true)
    expect(wrapper.find('[role="button"]').exists()).toBe(false)
    expect(cardTrigger.find('button').exists()).toBe(false)
    await cardTrigger.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/orders')

    // Loading state renders skeletons instead of cards after anti-flicker delay (150ms)
    vi.useFakeTimers()
    await wrapper.setProps({ loading: true })
    await vi.advanceTimersByTimeAsync(160)
    await flushPromises()
    vi.useRealTimers()
    expect(wrapper.text()).not.toContain('+14.5%')
    wrapper.unmount()
  })

  it('renders ChartWidget across 9 chart modes, interactive legend toggle, radial slice toggle, and empty state', async () => {
    const sampleData: Record<string, unknown>[] = [
      { name: 'Jan', revenue: 120, cost: 80 },
      { name: 'Feb', revenue: 240, cost: 110 },
    ]
    const config = {
      revenue: { label: '营收', color: 'var(--chart-1)' },
      cost: { label: '成本', color: 'var(--chart-2)' },
    }
    const filterFields: WidgetFilterField[] = [
      { key: 'showAvg', kind: 'switch', label: '均值参考线', defaultValue: false },
    ]

    const Host = defineComponent({
      components: { ChartWidget },
      setup() {
        return { sampleData, config, filterFields }
      },
      props: {
        type: { type: String as () => ChartWidgetType, default: 'area' },
        data: { type: Array as () => Record<string, unknown>[], default: undefined },
      },
      template: `
        <ChartWidget
          title="趋势分析"
          :type="type"
          :data="data ?? sampleData"
          :config="config"
          label-key="name"
          value-key="revenue"
          :series-keys="['revenue', 'cost']"
          :filter-fields="filterFields"
          :exportable="true"
        />
      `,
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n] },
    })

    expect(wrapper.text()).toContain('趋势分析')
    // Interactive legend toggles '营收' visibility and handles hiding all series cleanly
    const legendButtons = wrapper.findAll('button[aria-pressed]')
    expect(legendButtons).toHaveLength(2)
    await legendButtons[0]!.trigger('click')
    await legendButtons[1]!.trigger('click')
    expect(wrapper.text()).toContain(i18n.global.t('widget.noVisibleSeries'))

    const resetSeriesBtn = wrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('widget.resetSeries')))
    expect(resetSeriesBtn).toBeTruthy()
    await resetSeriesBtn!.trigger('click')

    // Switch across multi-series XY chart types sequentially
    await wrapper.setProps({ type: 'line' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)
    await wrapper.setProps({ type: 'stacked-area' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)
    await wrapper.setProps({ type: 'bar' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)
    await wrapper.setProps({ type: 'stacked-bar' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)
    await wrapper.setProps({ type: 'horizontal-bar' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)
    await wrapper.setProps({ type: 'scatter' })
    expect(wrapper.find('[data-slot="chart"]').exists()).toBe(true)

    // Donut & Pie interactive slice toggle & percentage
    await wrapper.setProps({ type: 'donut' })
    expect(wrapper.find('ul').exists()).toBe(true)
    expect(wrapper.text()).toContain('Jan')
    expect(wrapper.text()).toContain('33.3%')

    const sliceButtons = wrapper.findAll('ul button[aria-pressed]')
    expect(sliceButtons).toHaveLength(2)
    await sliceButtons[0]!.trigger('click')
    expect(sliceButtons[0]!.attributes('aria-pressed')).toBe('false')
    expect(wrapper.text()).toContain('100%')

    await wrapper.setProps({ type: 'pie' })
    expect(wrapper.find('ul').exists()).toBe(true)

    await wrapper.setProps({ data: [] })
    expect(wrapper.text()).toContain(i18n.global.t('widget.noChartData'))

    // WidgetFilterPopover renders SchemaForm controls cleanly when opened
    await wrapper.setProps({ data: sampleData })
    const filterTrigger = wrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('widget.filters')))
    expect(filterTrigger).toBeTruthy()
    await filterTrigger!.trigger('click')
    await flushPromises()
    expect(document.body.querySelector('form')).toBeTruthy()

    wrapper.unmount()
  })

  it('provides unified polling pause/refresh controls on WidgetCard', async () => {
    const onRefresh = vi.fn<() => Promise<void>>().mockResolvedValue()
    const wrapper = mount(WidgetCard, {
      props: {
        title: '监控卡片',
        pollingInterval: 30000,
        onRefresh,
      },
      slots: {
        default: '<div class="text-sm">Widget Body</div>',
      },
      global: { plugins: [i18n] },
    })

    const refreshBtn = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === i18n.global.t('widget.refresh'))
    const pauseBtn = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === i18n.global.t('widget.pausePolling'))

    expect(refreshBtn).toBeTruthy()
    expect(pauseBtn).toBeTruthy()

    await refreshBtn!.trigger('click')
    expect(onRefresh).toHaveBeenCalledTimes(1)

    await pauseBtn!.trigger('click')
    const resumeBtn = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === i18n.global.t('widget.resumePolling'))
    expect(resumeBtn).toBeTruthy()

    const updatedRefresh = vi.fn<() => Promise<void>>().mockResolvedValue()
    await wrapper.setProps({ onRefresh: updatedRefresh })
    await refreshBtn!.trigger('click')
    expect(updatedRefresh).toHaveBeenCalledTimes(1)
    expect(onRefresh).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('exportChartSvg serializes the chart slot SVG rather than header icon SVGs', async () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <div data-slot="card-header"><button><svg data-id="header-icon"></svg></button></div>
      <div data-slot="chart"><svg data-id="chart-canvas"></svg></div>
    `
    let capturedBlob: Blob | null = null
    const createObjectURL = vi.fn<(obj: Blob) => string>((blob) => {
      capturedBlob = blob
      return 'blob:mock-svg'
    })
    const revokeObjectURL = vi.fn<(url: string) => void>()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    try {
      expect(exportChartSvg('metrics', root)).toBe(true)
      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-svg')
      expect(capturedBlob).not.toBeNull()
      const serializedXml = await capturedBlob!.text()
      expect(serializedXml).toContain('data-id="chart-canvas"')
      expect(serializedXml).not.toContain('data-id="header-icon"')
    } finally {
      clickSpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
