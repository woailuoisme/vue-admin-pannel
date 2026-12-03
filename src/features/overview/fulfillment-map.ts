import type { MapPointFeature } from '@/components/map'
import { FULFILLMENT_HUBS, resolveHubGeo, type TranslateFn } from '@/features/orders/logistics-geo'
import { i18n } from '@/locales'

export function buildDashboardFulfillmentPoints(translate: TranslateFn = (k) => i18n.global.t(k)): MapPointFeature[] {
  const unit = translate('overview.fulfillmentOrderUnit')
  return FULFILLMENT_HUBS.map((hub) => {
    const resolved = resolveHubGeo(hub, translate)
    return {
      id: resolved.id,
      title: resolved.label,
      subtitle: resolved.region,
      category: resolved.region,
      address: resolved.address,
      coordinates: resolved.coordinates,
      tone: resolved.tone,
      badge: resolved.region,
      metricLabel: unit,
      metricValue: resolved.orderCount,
    }
  })
}

export function buildDashboardDensityGeoJson(
  translate: TranslateFn = (k) => i18n.global.t(k),
): GeoJSON.FeatureCollection<GeoJSON.Point, { metricValue: number; title: string }> {
  return {
    type: 'FeatureCollection',
    features: FULFILLMENT_HUBS.map((hub) => {
      const resolved = resolveHubGeo(hub, translate)
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: resolved.coordinates },
        properties: { metricValue: resolved.orderCount / 30, title: resolved.label },
      }
    }),
  }
}
