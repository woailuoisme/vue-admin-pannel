import { computed, inject, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { RESOURCE_CONTEXT_KEY, type ResourcePluginContext } from '../plugin'
import type { AnyResourceDefinition, DataProvider, ResourceAction } from '../types'

export interface ResourceNavItem {
  title: string
  to: string
  icon: Component
  order: number
}

export interface ResourceNavGroup {
  key: string
  label: string
  order: number
  items: ResourceNavItem[]
}

/** 注入当前应用级或作用域级 Resource 上下文 */
export function useResourcePluginContext(): ResourcePluginContext {
  const ctx = inject(RESOURCE_CONTEXT_KEY, null)
  if (!ctx) {
    throw new Error(
      'useResourcePluginContext() requires createResourcePlugin() or provideResourceContext()',
    )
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

/**
 * 根据 Resource 注册表与权限状态自动派生侧边栏分组、激活状态与面包屑标题
 * @deprecated 应用外壳已改用 `src/components/layout/useAppNavigation`（声明式 `src/navigation.ts` + 权限裁决）。
 * 保留该组合式函数仅供资源引擎独立复用与既有测试，新代码请勿依赖。
 */
export function useResourceNavigation(options?: {
  staticGroups?: () => ResourceNavGroup[]
  extraRoutes?: () => ResourceNavItem[]
  fallbackTitle?: () => string
}) {
  const route = useRoute()
  const resources = useResourceRegistry()
  const { can } = useCan()

  const navGroups = computed<ResourceNavGroup[]>(() => {
    const groupMap = new Map<string, ResourceNavGroup>()

    for (const staticGroup of options?.staticGroups?.() ?? []) {
      groupMap.set(staticGroup.key, {
        ...staticGroup,
        items: [...staticGroup.items],
      })
    }

    for (const resource of resources) {
      if (!can(resource.name, 'list')) continue
      const listPath = resource.routes?.list ?? `/${resource.name}`
      const existing = groupMap.get(resource.meta.groupKey)
      const item: ResourceNavItem = {
        title: resource.meta.label(),
        to: listPath,
        icon: resource.meta.icon,
        order: resource.meta.order ?? 100,
      }

      if (existing) {
        existing.items.push(item)
      } else {
        groupMap.set(resource.meta.groupKey, {
          key: resource.meta.groupKey,
          label: resource.meta.group(),
          order: resource.meta.groupOrder ?? 100,
          items: [item],
        })
      }
    }

    const sortedGroups = [...groupMap.values()]
      .filter((group) => group.items.length > 0)
      .toSorted((a, b) => a.order - b.order)

    for (const group of sortedGroups) {
      group.items = group.items.toSorted((a, b) => a.order - b.order)
    }

    return sortedGroups
  })

  const allNavItems = computed(() => [
    ...navGroups.value.flatMap((group) => group.items),
    ...(options?.extraRoutes?.() ?? []),
  ])

  function isRouteActive(target: string): boolean {
    if (target === '/') {
      return route.path === '/'
    }
    return route.path === target || route.path.startsWith(`${target}/`)
  }

  const activeSectionTitle = computed(() => {
    return (
      allNavItems.value.find((item) => item.to !== '/' && isRouteActive(item.to))?.title ??
      options?.fallbackTitle?.() ??
      allNavItems.value[0]?.title ??
      ''
    )
  })

  return {
    navGroups,
    allNavItems,
    activeSectionTitle,
    isRouteActive,
  }
}
