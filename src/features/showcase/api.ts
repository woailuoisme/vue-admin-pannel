import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryOptions } from '@tanstack/vue-query'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { showcaseKeys } from './keys'
import type {
  ShowcaseMapBundle,
  ShowcaseMetricsBundle,
  ShowcaseOrderRecord,
  ShowcasePreset,
  ShowcaseProductSubmission,
  ShowcaseServicePatch,
  ShowcaseServiceRow,
} from './types'

/** 服务节点列表（服务端分页/筛选/排序，数据由 MSW 提供） */
export function fetchShowcaseServices(params: ListQueryParams, signal?: AbortSignal) {
  return http.get<PaginatedResponse<ShowcaseServiceRow>>('/showcase/services', {
    query: params,
    signal,
  })
}

export function patchShowcaseService(id: string, patch: ShowcaseServicePatch) {
  return http.patch<ShowcaseServiceRow>(`/showcase/services/${encodeURIComponent(id)}`, patch)
}

export function deleteShowcaseService(id: string) {
  return http.delete(`/showcase/services/${encodeURIComponent(id)}`)
}

export function resetShowcaseServices() {
  return http.post<{ reset: boolean; total: number }>('/showcase/services/reset')
}

export function fetchShowcaseOrder(preset: ShowcasePreset, signal?: AbortSignal) {
  return http.get<ShowcaseOrderRecord>(`/showcase/orders?preset=${preset}`, { signal })
}

export function fetchShowcaseMap(signal?: AbortSignal) {
  return http.get<ShowcaseMapBundle>('/showcase/map', { signal })
}

export function fetchShowcaseMetrics(jitter: number, signal?: AbortSignal) {
  return http.get<ShowcaseMetricsBundle>(`/showcase/metrics?jitter=${jitter}`, { signal })
}

export function submitShowcaseProduct(values: Record<string, unknown>) {
  return http.post<ShowcaseProductSubmission>('/showcase/products', values)
}

export const showcaseQueries = {
  order: (preset: MaybeRefOrGetter<ShowcasePreset>) =>
    queryOptions({
      queryKey: computed(() => showcaseKeys.order(toValue(preset))),
      queryFn: ({ signal }) => fetchShowcaseOrder(toValue(preset), signal),
    }),
  map: () =>
    queryOptions({
      queryKey: showcaseKeys.map(),
      queryFn: ({ signal }) => fetchShowcaseMap(signal),
    }),
  metrics: (getJitter: () => number) =>
    queryOptions({
      queryKey: showcaseKeys.metrics(),
      queryFn: ({ signal }) => fetchShowcaseMetrics(getJitter(), signal),
    }),
}
