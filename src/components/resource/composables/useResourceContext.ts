import { inject, provide, type InjectionKey, type Ref } from 'vue'
import { RESOURCE_CONTEXT_KEY, type ResourcePluginContext } from '../plugin'
import type {
  AnyResourceDefinition,
  DataProvider,
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
} from '../types'

export interface ResourceShowScope {
  deps: unknown
  updating: Readonly<Ref<boolean>>
  onOptimisticPatch: (input: ResourceOptimisticPatchInput<ResourceRecord, object>) => Promise<unknown>
  can: (action: ResourceAction, record?: ResourceRecord) => boolean
}

const RESOURCE_SHOW_SCOPE_KEY: InjectionKey<ResourceShowScope> = Symbol('resource-show-scope')

export function provideResourceShowScope(scope: ResourceShowScope): void {
  provide(RESOURCE_SHOW_SCOPE_KEY, scope)
}

export function tryUseResourceShowScope(): ResourceShowScope | null {
  return inject(RESOURCE_SHOW_SCOPE_KEY, null)
}

/** 注入当前应用级或作用域级 Resource 上下文 */
export function useResourcePluginContext(): ResourcePluginContext {
  const ctx = inject(RESOURCE_CONTEXT_KEY, null)
  if (!ctx) {
    throw new Error('useResourcePluginContext() requires createResourcePlugin() or provideResourceContext()')
  }
  return ctx
}

/** 获取当前生效的 Refine DataProvider */
export function useDataProvider(): DataProvider {
  return useResourcePluginContext().dataProvider
}

/** 获取已注册的所有业务资源定义 */
export function useResourceRegistry(): readonly AnyResourceDefinition[] {
  return useResourcePluginContext().resources
}

/** 按资源名查找已注册的资源定义 */
export function useResource(name: string): AnyResourceDefinition {
  const found = useResourceRegistry().find((item) => item.name === name)
  if (!found) {
    throw new Error(`Resource "${name}" is not registered in ResourceRegistry`)
  }
  return found
}

/** 统一权限查询 Hook（基于 AccessControlProvider，未配置时默认放行） */
export function useCan() {
  const { accessControlProvider } = useResourcePluginContext()

  function can(resource: string, action: ResourceAction, record?: unknown): boolean {
    if (!accessControlProvider) {
      return true
    }
    return accessControlProvider.can({ resource, action, record })
  }

  return { can }
}
