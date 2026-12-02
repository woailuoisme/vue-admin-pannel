import type { MapPointFeature } from '@/components/map'
import { FULFILLMENT_HUBS, resolveHubGeo } from '@/features/orders/logistics-geo'
import { i18n } from '@/locales'

export function buildDashboardFulfillmentPoints(): MapPointFeature[] {
  const unit = i18n.global.t('overview.fulfillmentOrderUnit')
  return FULFILLMENT_HUBS.map((hub) => {
    const resolved = resolveHubGeo(hub)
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

export function buildDashboardDensityGeoJson(): GeoJSON.FeatureCollection<
  GeoJSON.Point,
  { metricValue: number; title: string }
> {
  return {
    type: 'FeatureCollection',
    features: FULFILLMENT_HUBS.map((hub) => {
      const resolved = resolveHubGeo(hub)
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: resolved.coordinates },
        properties: { metricValue: resolved.orderCount / 30, title: resolved.label },
      }
    }),
  }
}
