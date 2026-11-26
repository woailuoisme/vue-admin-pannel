import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { Activity, DollarSign, TrendingUp } from '@lucide/vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  codeEntry,
  colorEntry,
  customEntry,
  iconEntry,
  imageEntry,
  infoGrid,
  Infolist,
  infoSection,
  infoTabs,
  keyValueEntry,
  repeatableEntry,
  textEntry,
  type InfolistNode,
} from '@/components/infolist'
import {
  ChartWidget,
  StatsOverviewWidget,
  type ChartWidgetType,
  type StatItemConfig,
  type WidgetFilterField,
} from '@/components/widget'
import { i18n } from '@/locales'

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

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

    const schema: InfolistNode[] = [
      infoSection({
        heading: '订单概况',
        columns: 2,
        children: [
          textEntry({ name: 'orderNo', label: '订单号', mono: true, copyable: true }),
          textEntry({ name: 'customer.name', label: '客户' }),
          textEntry({
            name: 'status',
            label: '状态',
            statusDot: 'success',
            badge: { variant: 'default', label: () => '已支付' },
          }),
          textEntry({ name: 'amountCents', label: '金额', money: true }),
          iconEntry({ name: 'verified', label: '核验', boolean: true }),
          colorEntry({ name: 'brandColor', label: '主题色' }),
          imageEntry({ name: 'avatar', label: '头像', fallback: 'Z', circular: true }),
          customEntry({
            name: '_custom',
            label: '自定义标记',
            render: () => h('span', { class: 'custom-chip' }, 'VIP-ONLY'),
          }),
        ],
      }),
      infoGrid({
        columns: 1,
        children: [
          keyValueEntry({ name: 'metadata', label: '扩展键值' }),
          codeEntry({ name: 'payload', label: '回调报文', language: 'json' }),
          repeatableEntry({
            name: 'lines',
            label: '商品明细',
            layout: 'table',
            schema: [
              textEntry({ name: 'title', label: '商品名' }),
              textEntry({ name: 'qty', label: '数量', numeric: true }),
            ],
          }),
        ],
      }),
      infoTabs({
        tabs: [
          {
            key: 'cards',
            label: '卡片模式',
            children: [
              repeatableEntry({
                name: 'lines',
                label: '明细卡片',
                layout: 'cards',
                schema: [textEntry({ name: 'title', label: '商品' })],
              }),
            ],
          },
        ],
      }),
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

    const stats: StatItemConfig[] = [
      {
        key: 'rev',
        label: '总营收',
        value: '¥9,900.00',
        badge: { label: '本月', variant: 'outline' },
        deltaPct: 14.5,
        deltaLabel: 'vs 上期',
        icon: DollarSign,
        chartType: 'area',
        chart: [
          { value: 10, label: '05/01' },
          { value: 20, label: '05/02' },
          { value: 35, label: '05/03' },
        ],
        progress: { value: 68, max: 100, label: '月度目标' },
        to: '/orders',
      },
      {
        key: 'orders',
        label: '订单数',
        value: 42,
        deltaPct: -3.2,
        icon: Activity,
        iconPosition: 'start',
        chartType: 'bar',
        chart: [4, 8, 6, 12],
        description: '较上周小幅波动',
        descriptionIcon: TrendingUp,
        descriptionIconPosition: 'after',
      },
      {
        key: 'blank',
        label: '退款额',
        value: null,
        placeholder: '暂无记录',
      },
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
    expect(wrapper.find('svg polyline').exists()).toBe(true)
    expect(wrapper.findAll('svg rect')).toHaveLength(4)

    await wrapper.find('[role="button"]').trigger('keydown.enter')
    expect(pushSpy).toHaveBeenCalledWith('/orders')

    // Loading state renders skeletons instead of cards
    await wrapper.setProps({ loading: true })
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

    const resetSeriesBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes(i18n.global.t('widget.resetSeries')))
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
    wrapper.unmount()
  })
})
