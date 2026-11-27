import { createRestDataProvider } from '@/components/resource'
import type { ListQueryParams } from '@/lib/api-types'
import { http } from '@/lib/http'
import type {
  ShowcaseMapBundle,
  ShowcaseMetricsBundle,
  ShowcaseOrdersResponse,
  ShowcasePreset,
  ShowcaseProductSubmission,
  ShowcaseServicePatch,
  ShowcaseServiceRow,
} from './types'

const showcaseProvider = createRestDataProvider(http)

/** 服务节点列表（服务端分页/筛选/排序，数据由 MSW 提供） */
export function fetchShowcaseServices(params: ListQueryParams, signal?: AbortSignal) {
  return showcaseProvider.getList<ShowcaseServiceRow>('showcase/services', params, signal)
}

export function patchShowcaseService(id: string, patch: ShowcaseServicePatch) {
  return showcaseProvider.update<ShowcaseServiceRow, ShowcaseServicePatch>(
    'showcase/services',
    id,
    patch,
  )
}

export function deleteShowcaseService(id: string) {
  return showcaseProvider.deleteOne('showcase/services', id)
}

export function resetShowcaseServices() {
  return http.post<{ reset: boolean; total: number }>('/showcase/services/reset')
}

export function fetchShowcaseOrder(preset: ShowcasePreset, signal?: AbortSignal) {
  return http.get<ShowcaseOrdersResponse>(`/showcase/orders?preset=${preset}`, { signal })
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
