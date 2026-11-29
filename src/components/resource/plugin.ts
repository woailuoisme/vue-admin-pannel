import { provide, type InjectionKey, type Plugin } from 'vue'
import type { AccessControlProvider, AnyResourceDefinition, DataProvider } from './types'

export interface ResourcePluginContext {
  dataProvider: DataProvider
  accessControlProvider?: AccessControlProvider
  resources: readonly AnyResourceDefinition[]
}

export interface CreateResourcePluginOptions {
  dataProvider: DataProvider
  accessControlProvider?: AccessControlProvider
  resources?: readonly AnyResourceDefinition[]
}

export const RESOURCE_CONTEXT_KEY: InjectionKey<ResourcePluginContext> = Symbol('resource-context')

function wrapProviderWithEndpoints(
  baseProvider: DataProvider,
  resources: readonly AnyResourceDefinition[],
): DataProvider {
  const endpointOverrides = new Map<string, string>()
  for (const res of resources) {
    if (res.endpoint && res.endpoint !== res.name) {
      endpointOverrides.set(res.name, res.endpoint)
    }
  }
  if (endpointOverrides.size === 0) {
    return baseProvider
  }
  const mapResource = (name: string) => endpointOverrides.get(name) ?? name
  return {
    getList: (resource, params, signal) =>
      baseProvider.getList(mapResource(resource), params, signal),
    getOne: (resource, id, signal) => baseProvider.getOne(mapResource(resource), id, signal),
    create: (resource, payload) => baseProvider.create(mapResource(resource), payload),
    update: (resource, id, data) => baseProvider.update(mapResource(resource), id, data),
    deleteOne: (resource, id) => baseProvider.deleteOne(mapResource(resource), id),
  }
}

function normalizePluginContext(options: CreateResourcePluginOptions): ResourcePluginContext {
  const resources = options.resources ?? []
  return {
    dataProvider: wrapProviderWithEndpoints(options.dataProvider, resources),
    accessControlProvider: options.accessControlProvider,
    resources,
  }
}

/** 安装全局 Resource 注册表、DataProvider 与权限提供者 */
export function createResourcePlugin(options: CreateResourcePluginOptions): Plugin {
  const context = normalizePluginContext(options)
  return {
    install(app) {
      app.provide(RESOURCE_CONTEXT_KEY, context)
    },
  }
}

/** 作用域注入 Resource 上下文（适合组件测试或局部覆写 Provider） */
export function provideResourceContext(
  options: CreateResourcePluginOptions,
): ResourcePluginContext {
  const context = normalizePluginContext(options)
  provide(RESOURCE_CONTEXT_KEY, context)
  return context
}
