import { defineComponent } from 'vue'
import { RouterLink, createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { Activity, DollarSign, TrendingUp } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ColorSwatch, ImageThumb, SectionCard } from '@/components/display'
import {
  AsyncDetailCodeBlock,
  DetailItem,
  DetailKeyValue,
  DetailList,
  DetailRepeatable,
  type DetailRepeatableColumn,
} from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import {
  ChartWidget,
  exportChartSvg,
  StatsOverviewWidget,
  WidgetCard,
  type ChartWidgetType,
  type StatCardItem,
  type WidgetFilterField,
} from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import { setAppLocale } from '@/locales'
import { m } from '@/paraglide/messages'

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
    ],
  })
}

describe('DetailList & Widgets (StatsOverviewWidget, StatCard, ChartWidget)', () => {
  afterEach(() => {
    setAppLocale('zh-CN')
    document.body.innerHTML = ''
  })

  it('renders SectionCard, DetailList, DetailItem, DetailKeyValue, AsyncDetailCodeBlock, and DetailRepeatable', async () => {
    const router = createTestRouter()

    interface LineItem {
      id: string
      title: string
      qty: number
    }

    const lineColumns: readonly DetailRepeatableColumn<LineItem>[] = [
      { key: 'title', label: '商品名' },
      { key: 'qty', label: '数量', align: 'end' },
    ]

    const Host = defineComponent({
      components: {
        AsyncDetailCodeBlock,
        Badge,
        ColorSwatch,
        DetailItem,
        DetailKeyValue,
        DetailList,
        DetailRepeatable,
        ImageThumb,
        RouterLink,
        SectionCard,
        Activity,
      },
      setup() {
        return {
          formattedMoney: formatCurrencyCents(12800, 'zh-CN'),
          metadata: { source: 'web', channel: 'direct' },
          payload: '{"ok":true}',
          lines: [
            { id: 'l1', title: '机械键盘', qty: 2 },
            { id: 'l2', title: '鼠标垫', qty: 1 },
          ] as LineItem[],
          lineColumns,
        }
      },
      template: `
        <DetailList :columns="2">
          <SectionCard title="订单概况" :columns="2">
            <DetailItem label="订单号" value="ORD-2026-001" mono copyable />
            <DetailItem label="客户" value="张三" />
            <DetailItem label="状态" value="paid">
              <Badge variant="default">已支付</Badge>
            </DetailItem>
            <DetailItem label="金额" :value="formattedMoney" numeric />
            <DetailItem label="图标链接订单">
              <RouterLink to="/orders" class="inline-flex items-center gap-1 underline">
                <Activity class="size-3.5" />
                ORD-2026-001
              </RouterLink>
            </DetailItem>
            <DetailItem label="金额链接">
              <RouterLink to="/orders" class="underline">{{ formattedMoney }}</RouterLink>
            </DetailItem>
            <DetailItem label="主题色" value="#3b82f6">
              <ColorSwatch color="#3b82f6" show-label />
            </DetailItem>
            <DetailItem label="头像">
              <ImageThumb fallback="Z" shape="circle" />
            </DetailItem>
            <DetailItem label="自定义标记">
              <span class="custom-chip">VIP-ONLY</span>
            </DetailItem>
          </SectionCard>

          <DetailKeyValue label="扩展键值" :record="metadata" span="full" />
          <AsyncDetailCodeBlock label="回调报文" :value="payload" language="json" span="full" />

          <DetailRepeatable label="商品明细" :items="lines" layout="table" :table-columns="lineColumns" span="full" />

          <DetailRepeatable label="明细卡片" :items="lines" layout="cards" :columns="2" span="full">
            <template #item="{ item }">
              <span>{{ item.title }}</span>
            </template>
          </DetailRepeatable>
        </DetailList>
      `,
    })

    const wrapper = mount(Host, {
      global: { plugins: [router] },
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

    const orderLinks = wrapper.findAll('a[href="/orders"]')
    expect(orderLinks).toHaveLength(2)
    expect(orderLinks[0]!.text()).toContain('ORD-2026-001')
    expect(orderLinks[0]!.find('svg').exists()).toBe(true)
    expect(orderLinks[1]!.text()).toContain('128.00')

    const tables = wrapper.findAll('table')
    expect(tables).toHaveLength(2)
    expect(tables[1]!.findAll('th').map((th) => th.text())).toEqual(['商品名', '数量'])

    expect(wrapper.findAll('[data-slot="card"]').length).toBeGreaterThanOrEqual(2)

    wrapper.unmount()
  })

  it('renders StatsOverviewWidget heading, placeholder, progress, bar/area sparklines, and keyboard navigation', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()
    const pushSpy = vi.spyOn(router, 'push')
    const clickSpy = vi.fn<() => void>()

    const stats: StatCardItem[] = [
      {
        key: 'rev',
        label: '总营收',
        value: '¥9,900.00',
        badge: { label: '本月', variant: 'outline' },
        deltaPct: 14.5,
        deltaLabel: 'vs 上期',
        icon: DollarSign,
        tooltip: '近30日营收总额',
        chart: [
          { value: 10, label: '05/01' },
          { value: 20, label: '05/02' },
          { value: 35, label: '05/03' },
        ],
        chartType: 'area',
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
        chart: [4, 8, 6, 12],
        chartType: 'bar',
        description: '较上周小幅波动',
        descriptionIcon: TrendingUp,
        descriptionIconPosition: 'after',
        onClick: clickSpy,
      },
      { key: 'rating', label: '评分', value: 4.5 },
      { key: 'precision', label: '命中率', value: 0.1234 },
      { key: 'avg', label: '均值', value: 12.3456, maximumFractionDigits: 3 },
      { key: 'blank', label: '退款额', value: null, placeholder: '暂无记录' },
    ]

    const wrapper = mount(StatsOverviewWidget, {
      props: {
        heading: '实时指标',
        description: '自动同步核心业务指标',
        stats,
        columns: { default: 1, sm: 2, lg: 3 },
        loading: false,
      },
      global: { plugins: [router] },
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
    expect(wrapper.text()).toContain('0.1234')
    expect(wrapper.text()).toContain('12.346')
    expect(wrapper.find('svg polyline').exists()).toBe(true)
    expect(wrapper.findAll('svg rect')).toHaveLength(4)

    const linkTrigger = wrapper.find('a[data-slot="stat-card-trigger"]')
    expect(linkTrigger.exists()).toBe(true)
    expect(linkTrigger.attributes('href')).toBe('/orders')
    expect(wrapper.find('[role="button"]').exists()).toBe(false)
    expect(linkTrigger.find('button').exists()).toBe(false)
    expect(wrapper.find('[data-slot="card-action"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="近30日营收总额"]').exists()).toBe(true)
    await linkTrigger.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/orders')

    const buttonTrigger = wrapper.find('button[data-slot="stat-card-trigger"]')
    expect(buttonTrigger.exists()).toBe(true)
    await buttonTrigger.trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)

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
      global: { plugins: [] },
    })

    expect(wrapper.text()).toContain('趋势分析')
    const legendButtons = wrapper.findAll('button[aria-pressed]')
    expect(legendButtons).toHaveLength(2)
    await legendButtons[0]!.trigger('click')
    await legendButtons[1]!.trigger('click')
    expect(wrapper.text()).toContain(m.widget_no_visible_series())

    const resetSeriesBtn = wrapper.findAll('button').find((b) => b.text().includes(m.widget_reset_series()))
    expect(resetSeriesBtn).toBeTruthy()
    await resetSeriesBtn!.trigger('click')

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
    expect(wrapper.text()).toContain(m.widget_no_chart_data())

    // WidgetFilterPopover renders native shadcn-vue controls cleanly when opened and resets in-place without remounting
    await wrapper.setProps({ data: sampleData })
    const filterTrigger = wrapper.findAll('button').find((b) => b.text().includes(m.widget_filters()))
    expect(filterTrigger).toBeTruthy()
    await filterTrigger!.trigger('click')
    await flushPromises()
    const popoverEl = document.body.querySelector('[data-slot="popover-content"]')
    expect(popoverEl).toBeTruthy()

    const switchEl = popoverEl!.querySelector<HTMLElement>('[role="switch"]')
    expect(switchEl).toBeTruthy()
    switchEl!.click()
    await flushPromises()

    const resetFilterBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(m.widget_reset()),
    )
    expect(resetFilterBtn).toBeTruthy()
    resetFilterBtn!.click()
    await flushPromises()
    expect(document.body.querySelector('[data-slot="popover-content"]')).toBe(popoverEl)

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
      global: { plugins: [] },
    })

    const refreshBtn = wrapper.findAll('button').find((b) => b.attributes('aria-label') === m.widget_refresh())
    const pauseBtn = wrapper.findAll('button').find((b) => b.attributes('aria-label') === m.widget_pause_polling())

    expect(refreshBtn).toBeTruthy()
    expect(pauseBtn).toBeTruthy()

    await refreshBtn!.trigger('click')
    expect(onRefresh).toHaveBeenCalledTimes(1)

    await pauseBtn!.trigger('click')
    const resumeBtn = wrapper.findAll('button').find((b) => b.attributes('aria-label') === m.widget_resume_polling())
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

    vi.useFakeTimers()
    try {
      expect(exportChartSvg('metrics', root)).toBe(true)
      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(1000)
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-svg')
      expect(capturedBlob).not.toBeNull()
      const serializedXml = await capturedBlob!.text()
      expect(serializedXml).toContain('data-id="chart-canvas"')
      expect(serializedXml).not.toContain('data-id="header-icon"')
    } finally {
      vi.useRealTimers()
      clickSpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
