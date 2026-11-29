import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import type { DataProvider } from './types'

export type RestHttpClient = Pick<typeof http, 'get' | 'post' | 'patch' | 'delete'>

function resolveResourcePath(resource: string, endpointMap?: Record<string, string>): string {
  const segment = endpointMap?.[resource] ?? resource
  return segment.startsWith('/') ? segment : `/${segment}`
}

/** 基于项目 HTTP 客户端构建标准 Refine REST DataProvider */
export function createRestDataProvider(
  client: RestHttpClient = http,
  endpointMap?: Record<string, string>,
): DataProvider {
  return {
    getList<T>(resource: string, params: ListQueryParams, signal?: AbortSignal) {
      return client.get<PaginatedResponse<T>>(resolveResourcePath(resource, endpointMap), {
        query: params,
        signal,
      })
    },
    getOne<T>(resource: string, id: string, signal?: AbortSignal) {
      return client.get<T>(
        `${resolveResourcePath(resource, endpointMap)}/${encodeURIComponent(id)}`,
        {
          signal,
        },
      )
    },
    create<T, TPayload = unknown>(resource: string, payload: TPayload) {
      return client.post<T>(resolveResourcePath(resource, endpointMap), payload)
    },
    update<T, TPatch = unknown>(resource: string, id: string, data: TPatch) {
      return client.patch<T>(
        `${resolveResourcePath(resource, endpointMap)}/${encodeURIComponent(id)}`,
        data,
      )
    },
    deleteOne(resource: string, id: string) {
      return client.delete(
        `${resolveResourcePath(resource, endpointMap)}/${encodeURIComponent(id)}`,
      )
    },
  }
}
