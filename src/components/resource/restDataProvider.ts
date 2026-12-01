import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import type { DataProvider } from './types'

export type RestHttpClient = Pick<typeof http, 'get' | 'post' | 'patch' | 'delete'>

function resolveResourcePath(resource: string): string {
  return resource.startsWith('/') ? resource : `/${resource}`
}

/** 基于项目 HTTP 客户端构建标准 Refine REST DataProvider（自定义 endpoint 统一由 ResourcePlugin 映射） */
export function createRestDataProvider(client: RestHttpClient = http): DataProvider {
  return {
    getList<T>(resource: string, params: ListQueryParams, signal?: AbortSignal) {
      return client.get<PaginatedResponse<T>>(resolveResourcePath(resource), {
        query: params,
        signal,
      })
    },
    getOne<T>(resource: string, id: string, signal?: AbortSignal) {
      return client.get<T>(`${resolveResourcePath(resource)}/${encodeURIComponent(id)}`, {
        signal,
      })
    },
    create<T, TPayload = unknown>(resource: string, payload: TPayload) {
      return client.post<T>(resolveResourcePath(resource), payload)
    },
    update<T, TPatch = unknown>(resource: string, id: string, data: TPatch) {
      return client.patch<T>(`${resolveResourcePath(resource)}/${encodeURIComponent(id)}`, data)
    },
    deleteOne(resource: string, id: string) {
      return client.delete(`${resolveResourcePath(resource)}/${encodeURIComponent(id)}`)
    },
  }
}
