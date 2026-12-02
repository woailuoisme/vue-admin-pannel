import { defineComponent, h, onMounted } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAppNavigation } from '@/components/layout/useAppNavigation'
import { createResourcePlugin, createRestDataProvider } from '@/components/resource'
import FormShowcaseView from '@/features/showcase/form/FormShowcaseView.vue'
import GraphShowcaseView from '@/features/showcase/graph/GraphShowcaseView.vue'
import InfolistShowcaseView from '@/features/showcase/infolist/InfolistShowcaseView.vue'
import MapShowcaseView from '@/features/showcase/map/MapShowcaseView.vue'
import TableShowcaseView from '@/features/showcase/table/TableShowcaseView.vue'
import WidgetShowcaseView from '@/features/showcase/widget/WidgetShowcaseView.vue'
import { i18n } from '@/locales'
import { showcaseHandlers } from '@/mocks/handlers/showcase'
import { resetShowcaseDb } from '@/mocks/showcase/db'
import { appResources } from '@/resources'

const mapSpy = {
  flyTo: vi.fn<(opts: Record<string, unknown>) => void>(),
  fitBounds: vi.fn<(bounds: unknown, opts?: Record<string, unknown>) => void>(),
  resize: vi.fn<() => void>(),
  zoomTo: vi.fn<(zoom: number, opts?: Record<string, unknown>) => void>(),
  resetNorthPitch: vi.fn<(opts?: Record<string, unknown>) => void>(),
  getZoom: vi.fn<() => number>(() => 5),
  on: vi.fn<(ev: string, fn: () => void) => void>(),
  off: vi.fn<(ev: string, fn: () => void) => void>(),
  getSource: vi.fn<() => null>(() => null),
}

vi.mock('@/components/ui/map', () => {
  const Map = defineComponent({
    name: 'MockShowcaseMap',
    emits: ['load', 'click'],
    setup(_props, { emit, slots }) {
      onMounted(() => emit('load', mapSpy))
      return () => h('div', { 'data-testid': 'mock-map' }, slots.default?.())
    },
  })
  const MapControls = defineComponent({
    name: 'MockShowcaseMapControls',
    setup: () => () => h('div'),
  })
  const MapMarker = defineComponent({
    name: 'MockShowcaseMapMarker',
    setup:
      (_props, { slots }) =>
      () =>
        h('div', slots.default?.()),
  })
  const MapPopup = defineComponent({
    name: 'MockShowcaseMapPopup',
    setup:
      (_props, { slots }) =>
      () =>
        h('div', slots.default?.()),
  })
  return { Map, MapControls, MapMarker, MapPopup }
})

vi.mock('@geoql/v-maplibre', () => ({
  VLayerMaplibreCluster: defineComponent({ name: 'MockVCluster', setup: () => () => h('div') }),
  VLayerMaplibreGeojson: defineComponent({ name: 'MockVGeojson', setup: () => () => h('div') }),
  VLayerMaplibreRoute: defineComponent({ name: 'MockVRoute', setup: () => () => h('div') }),
}))

vi.mock('@unovis/vue', () => {
  const ContainerStub = defineComponent({
    name: 'MockUnovisContainer',
    setup:
      (_props, { slots }) =>
      () =>
        h('div', { 'data-mock-unovis': 'container' }, slots.default?.()),
  })
  const LeafStub = defineComponent({
    name: 'MockUnovisLeaf',
    setup: () => () => null,
  })
  return {
    VisSingleContainer: ContainerStub,
    VisXYContainer: ContainerStub,
    VisArea: LeafStub,
    VisAxis: LeafStub,
    VisChordDiagram: LeafStub,
    VisCrosshair: LeafStub,
    VisDonut: LeafStub,
    VisGraph: LeafStub,
    VisGroupedBar: LeafStub,
    VisLine: LeafStub,
    VisPlotline: LeafStub,
    VisSankey: LeafStub,
    VisScatter: LeafStub,
    VisStackedBar: LeafStub,
    VisTooltip: LeafStub,
    VisTreemap: LeafStub,
  }
})

async function activateTab(trigger: { element: Element }) {
  trigger.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  await flushPromises()
}

function createShowcaseRouter(initialPath = '/showcase/form') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/orders/:id', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
      { path: '/showcase/form', component: { template: '<div />' } },
      { path: '/showcase/graph', component: { template: '<div />' } },
      { path: '/showcase/infolist', component: { template: '<div />' } },
      { path: '/showcase/map', component: { template: '<div />' } },
      { path: '/showcase/table', component: { template: '<div />' } },
      { path: '/showcase/widget', component: { template: '<div />' } },
    ],
  })
  return { router, initialPath }
}

async function mountShowcaseComponent(component: unknown, path: string, stubs?: Record<string, boolean>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const { router } = createShowcaseRouter(path)
  await router.push(path)
  await router.isReady()

  return trackWrapper(
    mount(component as never, {
      attachTo: document.body,
      global: {
        plugins: [pinia, [VueQueryPlugin, { queryClient }], router, i18n],
        ...(stubs ? { stubs } : {}),
      },
    }),
  )
}

const server = setupServer(...showcaseHandlers)
const activeWrappers: Array<{ unmount: () => void }> = []

function trackWrapper<T extends { unmount: () => void }>(wrapper: T): T {
  activeWrappers.push(wrapper)
  return wrapper
}

describe('Showcase Pages & Navigation Group', () => {
  beforeAll(() => {
    server.listen({ onUnhandledFrame: 'error' })
  })

  afterAll(() => {
    server.close()
  })

  beforeEach(() => {
    server.resetHandlers()
    resetShowcaseDb()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    while (activeWrappers.length > 0) {
      activeWrappers.pop()?.unmount()
    }
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('registers the showcase static group with all 5 module routes in useAppNavigation', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const { router } = createShowcaseRouter('/showcase/table')
    await router.push('/showcase/table')
    await router.isReady()

    let navGroupsResult: ReturnType<typeof useAppNavigation> | null = null
    const Probe = defineComponent({
      setup() {
        navGroupsResult = useAppNavigation()
        return {}
      },
      template: '<div />',
    })

    const resourcePlugin = createResourcePlugin({
      dataProvider: createRestDataProvider(),
      resources: [...appResources],
    })

    const probeWrapper = mount(Probe, {
      global: {
        plugins: [pinia, router, i18n, resourcePlugin],
      },
    })

    const showcaseRoot = navGroupsResult!.navGroups.value
      .flatMap((g) => g.items)
      .find((item) => item.id === 'showcase-root')
    expect(showcaseRoot).toBeDefined()
    expect(showcaseRoot!.children.map((item) => item.to)).toEqual([
      '/showcase/form',
      '/showcase/infolist',
      '/showcase/map',
      '/showcase/table',
      '/showcase/widget',
      '/showcase/graph',
      '/showcase/realtime',
    ])
    expect(navGroupsResult!.isNodeOpen(showcaseRoot!)).toBe(true)
    expect(navGroupsResult!.breadcrumbs.value.map((b) => b.title)).toEqual(['组件演示', '数据表格 Table'])
    expect(navGroupsResult!.activeSectionTitle.value).toBe('数据表格 Table')
    probeWrapper.unmount()
  })

  it('mounts FormShowcaseView, switches schema tabs, and renders the live JSON snapshot', async () => {
    const wrapper = await mountShowcaseComponent(FormShowcaseView, '/showcase/form')
    await flushPromises()

    expect(wrapper.text()).toContain('Keychron Q1 Pro')
    expect(wrapper.text()).toContain('SKU 编码前缀')

    const titleInput = wrapper
      .findAll('input')
      .find((input) => (input.element as HTMLInputElement).value.includes('Keychron Q1 Pro'))
    expect(titleInput).toBeDefined()
    await titleInput!.setValue('Modified Title Kept Across Tabs')

    const tabTriggers = wrapper.findAll('[role="tab"]')
    expect(tabTriggers.length).toBe(4)

    await activateTab(tabTriggers[2]!)
    expect(wrapper.text()).toContain('1. 组织信息')
    expect(wrapper.text()).toContain('Step 1 of 3')
    expect(wrapper.text()).toContain('Modified Title Kept Across Tabs')

    await activateTab(tabTriggers[3]!)
    expect(wrapper.text()).toContain('实时估算总额')
    wrapper.unmount()
  })

  it('mounts InfolistShowcaseView and switches between active and archived presets', async () => {
    const wrapper = await mountShowcaseComponent(InfolistShowcaseView, '/showcase/infolist')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('ORD-2026-8812'))
    expect(wrapper.text()).toContain('KBD-Q1P-BLK')

    const archivedBtn = wrapper.findAll('button').find((b) => b.text().includes('已归档审计快照'))
    expect(archivedBtn).toBeDefined()
    await archivedBtn!.trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('ORD-2025-1029'))
    wrapper.unmount()
  })

  it('mounts MapShowcaseView and switches across inspector, routes, and picker tabs', async () => {
    const wrapper = await mountShowcaseComponent(MapShowcaseView, '/showcase/map')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('上海洋山智能中心仓'))

    const tabTriggers = wrapper.findAll('[role="tab"]')
    expect(tabTriggers.length).toBe(3)

    await activateTab(tabTriggers[1]!)
    await vi.waitFor(() => expect(wrapper.text()).toContain('沪汉蓉高快干线'))

    await activateTab(tabTriggers[2]!)
    await vi.waitFor(() => expect(wrapper.text()).toContain('上海浦东张江集散中心'))
    wrapper.unmount()
  })

  it('mounts TableShowcaseView, renders all capabilities, and switches to media variants tab', async () => {
    const wrapper = await mountShowcaseComponent(TableShowcaseView, '/showcase/table')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('EDGE-SH-01'))
    expect(wrapper.text()).toContain('4.9')
    expect(wrapper.text()).toContain('(248)')

    const variantTab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('图片与列变体矩阵'))
    expect(variantTab).toBeDefined()
    await activateTab(variantTab!)
    await vi.waitFor(() => expect(wrapper.text()).toContain('docs.example.com/edge-gateway'))
    expect(wrapper.text()).toContain('+14.8%')
    wrapper.unmount()
  })

  it('mounts WidgetShowcaseView and renders KPI overview and ChartWidget instances', async () => {
    const wrapper = await mountShowcaseComponent(WidgetShowcaseView, '/showcase/widget')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('周累计 API 请求量'))
    expect(wrapper.text()).toContain('等待遥测接入')
    expect(wrapper.text()).toContain('多序列 XY 交互图表')
    expect(wrapper.text()).toContain('吞吐与算力散点分布图')
    wrapper.unmount()
  })

  it('mounts GraphShowcaseView and switches across relation visualization tabs', async () => {
    const wrapper = await mountShowcaseComponent(GraphShowcaseView, '/showcase/graph')
    await flushPromises()

    expect(wrapper.text()).toContain('暂无选中节点')
    const tabTriggers = wrapper.findAll('[role="tab"]')
    expect(tabTriggers.length).toBeGreaterThanOrEqual(2)
    await activateTab(tabTriggers[1]!)
    expect(wrapper.find('[role="tabpanel"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
