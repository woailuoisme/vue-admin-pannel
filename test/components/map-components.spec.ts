import { defineComponent, h, nextTick, onMounted } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/locales'

const mapSpy = {
  flyTo: vi.fn<(opts: Record<string, unknown>) => void>(),
  fitBounds: vi.fn<(bounds: unknown, opts?: Record<string, unknown>) => void>(),
  resize: vi.fn<() => void>(),
  zoomTo: vi.fn<(zoom: number, opts?: Record<string, unknown>) => void>(),
  resetNorthPitch: vi.fn<(opts?: Record<string, unknown>) => void>(),
  getZoom: vi.fn<() => number>(() => 5),
  on: vi.fn<(ev: string, fn: () => void) => void>(),
  off: vi.fn<(ev: string, fn: () => void) => void>(),
  getSource: vi.fn<(id: string) => { getClusterExpansionZoom?: (cid: number) => Promise<number> }>(
    () => ({
      getClusterExpansionZoom: () => Promise.resolve(9),
    }),
  ),
}

vi.mock('@/components/ui/map', () => {
  const Map = defineComponent({
    name: 'MockUiMap',
    props: ['center', 'zoom', 'styles'],
    emits: ['load', 'click', 'move', 'zoom'],
    setup(props, { emit, slots }) {
      onMounted(() => {
        emit('load', mapSpy)
      })
      return () =>
        h(
          'div',
          {
            'data-testid': 'mock-ui-map',
            'data-light-style':
              typeof props.styles?.light === 'string' ? props.styles.light : 'object',
            onClick: () =>
              emit('click', {
                lngLat: { lng: 121.5, lat: 31.2 },
              }),
          },
          slots.default?.(),
        )
    },
  })

  const MapControls = defineComponent({
    name: 'MockUiMapControls',
    setup() {
      return () => h('div', { 'data-testid': 'mock-ui-map-controls' })
    },
  })

  const MapMarker = defineComponent({
    name: 'MockUiMapMarker',
    props: ['coordinates', 'draggable'],
    emits: ['click', 'dragend'],
    setup(props, { emit, slots }) {
      return () =>
        h(
          'div',
          {
            'data-testid': 'mock-ui-map-marker',
            'data-coords': JSON.stringify(props.coordinates),
            onClick: (e: MouseEvent) => emit('click', e),
          },
          slots.default?.(),
        )
    },
  })

  const MapPopup = defineComponent({
    name: 'MockUiMapPopup',
    props: ['coordinates'],
    emits: ['close'],
    setup(props, { emit, slots }) {
      return () =>
        h(
          'div',
          {
            'data-testid': 'mock-ui-map-popup',
            'data-coords': JSON.stringify(props.coordinates),
          },
          [
            slots.default?.(),
            h(
              'button',
              {
                type: 'button',
                'data-testid': 'mock-popup-close',
                onClick: () => emit('close'),
              },
              'close',
            ),
          ],
        )
    },
  })

  return { Map, MapControls, MapMarker, MapPopup }
})

vi.mock('@geoql/v-maplibre', () => {
  const VLayerMaplibreCluster = defineComponent({
    name: 'MockVCluster',
    props: ['sourceId', 'source', 'visibility'],
    emits: ['cluster-click', 'point-click'],
    setup(props, { emit }) {
      return () =>
        h('div', { 'data-testid': 'mock-v-cluster', 'data-visible': String(props.visibility) }, [
          h(
            'button',
            {
              type: 'button',
              'data-testid': 'trigger-cluster-click',
              onClick: () =>
                emit('cluster-click', {
                  features: [{ properties: { point_count: 12, cluster_id: 7 } }],
                  coordinates: { lng: 116.4, lat: 39.9 },
                }),
            },
            'cluster',
          ),
          h(
            'button',
            {
              type: 'button',
              'data-testid': 'trigger-point-click',
              onClick: () =>
                emit('point-click', {
                  features: [{ id: 'hub-shanghai', properties: { id: 'hub-shanghai' } }],
                  coordinates: { lng: 121.16, lat: 31.29 },
                }),
            },
            'point',
          ),
        ])
    },
  })

  const VLayerMaplibreRoute = defineComponent({
    name: 'MockVRoute',
    props: ['id', 'coordinates', 'color', 'width'],
    emits: ['click'],
    setup(props, { emit }) {
      return () =>
        h('div', {
          'data-testid': 'mock-v-route',
          'data-points': String(props.coordinates?.length ?? 0),
          onClick: () => emit('click', { coordinates: { lng: 118.0, lat: 35.0 } }),
        })
    },
  })

  const VLayerMaplibreGeojson = defineComponent({
    name: 'MockVGeojson',
    props: ['sourceId', 'layerId', 'layer'],
    emits: ['on-click'],
    setup(props) {
      return () =>
        h('div', {
          'data-testid': 'mock-v-geojson',
          'data-layer-type': props.layer?.type,
        })
    },
  })

  return {
    VLayerMaplibreCluster,
    VLayerMaplibreRoute,
    VLayerMaplibreGeojson,
  }
})

import {
  buildMapExternalNavUrl,
  computeLngLatBounds,
  computeRouteDistanceKm,
  formatLngLat,
  haversineDistanceKm,
  interpolateRoutePosition,
  MapCanvas,
  MapClusterLayer,
  MapGeoJsonLayer,
  MapInspectorLayout,
  MapLegendHud,
  MapLocationPicker,
  MapRichMarker,
  MapRouteLayer,
  MapToolbarHud,
  pointsToGeoJson,
  type MapPickedLocation,
  type MapPointFeature,
} from '@/components/map'
import type { OrderDetail } from '@/features/orders/resource'
import {
  buildDashboardDensityGeoJson,
  buildDashboardFulfillmentPoints,
  getLocationPresets,
  resolveOrderLogisticsTrace,
} from '@/features/orders/logistics-geo'
import OrderLogisticsCard from '@/features/orders/OrderLogisticsCard.vue'

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserverMock {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

afterEach(() => {
  i18n.global.locale.value = 'zh-CN'
  vi.clearAllMocks()
})

describe('Pure Geo Math Utilities (geo.ts)', () => {
  it('computes accurate bounding boxes, haversine distance, route interpolation and GeoJSON', () => {
    const beijing: [number, number] = [116.4074, 39.9042]
    const shanghai: [number, number] = [121.4737, 31.2304]

    expect(computeLngLatBounds([])).toBeNull()
    expect(computeLngLatBounds([beijing, shanghai])).toEqual([
      [116.4074, 31.2304],
      [121.4737, 39.9042],
    ])

    const dist = haversineDistanceKm(beijing, shanghai)
    expect(dist).toBeGreaterThan(1050)
    expect(dist).toBeLessThan(1090)

    expect(computeRouteDistanceKm([beijing, shanghai])).toBeCloseTo(dist, 4)
    expect(interpolateRoutePosition([beijing, shanghai], 0)).toEqual(beijing)
    expect(interpolateRoutePosition([beijing, shanghai], 1)).toEqual(shanghai)
    const mid = interpolateRoutePosition([beijing, shanghai], 0.5)
    expect(mid?.[0]).toBeCloseTo((beijing[0] + shanghai[0]) / 2, 3)

    const geojson = pointsToGeoJson(buildDashboardFulfillmentPoints())
    expect(geojson.features).toHaveLength(6)
    expect(geojson.features[0]?.geometry.type).toBe('Point')
    expect(formatLngLat(beijing, 2)).toBe('116.41, 39.90')
    expect(buildMapExternalNavUrl(beijing, 12)).toContain('openstreetmap.org')
  })
})

describe('Admin Map Components Suite (src/components/map)', () => {
  it('mounts MapCanvas, propagates mutually exclusive MapRichMarker popups, and measures clicked routes', async () => {
    const onMeasure = vi.fn<(km: number, pts: [number, number][]) => void>()
    const Harness = defineComponent({
      components: { MapCanvas, MapRichMarker, MapToolbarHud, MapLegendHud, MapGeoJsonLayer },
      setup() {
        return {
          density: buildDashboardDensityGeoJson(),
          onMeasure,
        }
      },
      template: `
        <MapCanvas :fit-coordinates="[[116.4, 39.9], [121.4, 31.2]]" @measure-change="onMeasure">
          <MapGeoJsonLayer :data="density" mode="heatmap" />
          <MapRichMarker id="p1" :coordinates="[116.4, 39.9]" title="北京仓" variant="pin" />
          <MapRichMarker id="p2" :coordinates="[121.4, 31.2]" title="上海仓" variant="pulse" />
          <template #hud-top-right>
            <MapToolbarHud />
          </template>
          <template #hud-bottom-left>
            <MapLegendHud :items="[{ id: 'hub', label: '仓库节点', color: '#0ea5e9', count: 2 }]" />
          </template>
        </MapCanvas>
      `,
    })

    const wrapper = mount(Harness, { global: { plugins: [i18n] } })
    await flushPromises()

    expect(mapSpy.fitBounds).toHaveBeenCalled()
    expect(wrapper.find('[data-testid="mock-v-geojson"]').attributes('data-layer-type')).toBe(
      'heatmap',
    )

    const markers = wrapper.findAll('[data-testid="mock-ui-map-marker"]')
    await markers[0]!.trigger('click')
    expect(wrapper.findAll('[data-testid="mock-ui-map-popup"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('北京仓')

    // 点击第二个 Marker 互斥关闭前一个 Popup
    await markers[1]!.trigger('click')
    expect(wrapper.findAll('[data-testid="mock-ui-map-popup"]')).toHaveLength(1)
    expect(wrapper.text()).toContain('上海仓')

    // 打开测距模式并点击地图两次测量距离
    const measureBtn = wrapper.find('button[title="测距"]')
    await measureBtn.trigger('click')
    await wrapper.find('[data-testid="mock-ui-map"]').trigger('click')
    await wrapper.find('[data-testid="mock-ui-map"]').trigger('click')
    expect(onMeasure).toHaveBeenCalled()
    expect(wrapper.text()).toContain('累计直线距离')
    wrapper.unmount()
  })

  it('supports MapClusterLayer expansion zoom and point-click matching', async () => {
    const onPointClick = vi.fn<(pt: MapPointFeature | null) => void>()
    const points = buildDashboardFulfillmentPoints()
    const Harness = defineComponent({
      components: { MapCanvas, MapClusterLayer },
      setup() {
        return { points, onPointClick }
      },
      template: `
        <MapCanvas>
          <MapClusterLayer :points="points" @point-click="(pt) => onPointClick(pt)" />
        </MapCanvas>
      `,
    })

    const wrapper = mount(Harness, { global: { plugins: [i18n] } })
    await flushPromises()

    await wrapper.find('[data-testid="trigger-cluster-click"]').trigger('click')
    await flushPromises()
    expect(mapSpy.flyTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [116.4, 39.9], zoom: 9 }),
    )

    await wrapper.find('[data-testid="trigger-point-click"]').trigger('click')
    expect(onPointClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'hub-shanghai' }))
    wrapper.unmount()
  })

  it('handles MapLocationPicker preset selection, coordinate reset, and MapInspectorLayout bidirectional sync', async () => {
    const picked = vi.fn<(loc: MapPickedLocation | null) => void>()
    const picker = mount(MapLocationPicker, {
      props: {
        presets: getLocationPresets(),
        'onUpdate:modelValue': picked,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    const presetButtons = picker.findAll('button').filter((b) => b.text().includes('上海嘉定'))
    expect(presetButtons).toHaveLength(1)
    await presetButtons[0]!.trigger('click')

    expect(picked).toHaveBeenLastCalledWith(
      expect.objectContaining({
        label: '华东 · 上海嘉定智慧仓',
      }),
    )
    expect(mapSpy.flyTo).toHaveBeenCalled()
    picker.unmount()

    const onSelect = vi.fn<(pt: MapPointFeature) => void>()
    const inspector = mount(MapInspectorLayout, {
      props: {
        points: buildDashboardFulfillmentPoints(),
        selectedId: null,
        onSelect,
      },
      global: { plugins: [i18n] },
    })

    const searchInput = inspector.find('input')
    await searchInput.setValue('成都')
    await nextTick()
    expect(inspector.text()).toContain('成都双流冷链枢纽')
    expect(inspector.text()).not.toContain('上海嘉定智慧仓')

    const itemButton = inspector
      .findAll('button')
      .find((b) => b.text().includes('成都双流冷链枢纽'))
    await itemButton!.trigger('click')
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'hub-chengdu' }))
    inspector.unmount()
  })

  it('renders route tracking in OrderLogisticsCard for shipped orders and MapLocationCard when cancelled', async () => {
    const baseOrder: OrderDetail = {
      id: 'ord_test_01',
      orderNo: 'ORD-2026-001',
      userId: 'usr_1',
      status: 'shipped',
      totalCents: 19800,
      itemCount: 1,
      shippingAddress: '上海市浦东新区张江高科技园区 100 号',
      notes: '加急件',
      createdAt: '2026-11-26T10:00:00Z',
      updatedAt: '2026-11-26T11:00:00Z',
      customer: { id: 'usr_1', name: '李明', email: 'liming@example.com' },
      items: [
        {
          id: 'item_1',
          orderId: 'ord_test_01',
          productId: 'prd_1',
          productName: '机械键盘',
          sku: 'KB-01',
          unitPriceCents: 19800,
          quantity: 1,
          subtotalCents: 19800,
        },
      ],
    }

    const trace = resolveOrderLogisticsTrace(baseOrder)
    expect(trace.destination).toEqual([121.4737, 31.2304])
    expect(trace.progress).toBe(0.72)

    const shippedView = mount(OrderLogisticsCard, {
      props: { record: baseOrder },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    expect(shippedView.findComponent(MapRouteLayer).exists()).toBe(true)
    expect(shippedView.text()).toContain('物流履约路线追踪')
    shippedView.unmount()

    const cancelledView = mount(OrderLogisticsCard, {
      props: { record: { ...baseOrder, status: 'cancelled' } },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    expect(cancelledView.find('[data-slot="map-location-card"]').exists()).toBe(true)
    cancelledView.unmount()
  })
})
