import { computed, watch } from 'vue'
import { useStorage } from '@vueuse/core'
import { tryUseRoute } from '@/router/navigation'
import { usePermissions } from '@/composables/usePermissions'
import type { ResourceMetaEntry } from '@/lib/resource-meta'
import { appNavigation } from '@/navigation'
import { appResources } from '@/resources'
import type { PermissionSubjectName, ResourceAction } from '@/types/permission'
import {
  collectActiveAncestorIds,
  findNavBreadcrumbTrail,
  flattenNavLeafItems,
  hasActiveNavDescendant,
  isNavRouteActive,
  resolveNavigationTree,
  type AppNavigationSchema,
  type NavBreadcrumbItem,
  type NavFlatLeafItem,
  type NavPermissionChecker,
  type ResolvedNavGroup,
  type ResolvedNavItem,
} from './navigation'
import { m } from '@/paraglide/messages'

const NAV_OPEN_STORAGE_KEY = 'vue-admin:nav:open:v1'

export interface UseAppNavigationOptions {
  schema?: AppNavigationSchema
  resources?: readonly ResourceMetaEntry[]
  can?: NavPermissionChecker
}

/**
 * 聚合结构化菜单配置（src/navigation.ts）、轻量 ResourceMeta 注册表与 CASL 权限，
 * 提供树形折叠态持久化、路由激活自动展开、完整层级面包屑与命令面板直达条目。
 */
export function useAppNavigation(schemaOrOptions: AppNavigationSchema | UseAppNavigationOptions = appNavigation) {
  const route = tryUseRoute()

  const opts: UseAppNavigationOptions = 'groups' in schemaOrOptions ? { schema: schemaOrOptions } : schemaOrOptions
  const schema = opts.schema ?? appNavigation
  const resources = opts.resources ?? appResources

  const can: NavPermissionChecker =
    opts.can ??
    (() => {
      const { can: checkCan } = usePermissions()
      return (resource: string, action: ResourceAction) => checkCan(action, resource as PermissionSubjectName)
    })()

  const resolved = computed(() => resolveNavigationTree(schema, resources, can))
  const navGroups = computed<readonly ResolvedNavGroup[]>(() => resolved.value.groups)
  const extraRoutes = computed<readonly ResolvedNavItem[]>(() => resolved.value.extraRoutes)

  const allNavItems = computed<NavFlatLeafItem[]>(() => flattenNavLeafItems(navGroups.value, extraRoutes.value))

  const detailTitle = computed<string | undefined>(() => {
    if (!route) return undefined
    const rawId = (route.params as Record<string, unknown>).id
    if (typeof rawId === 'string' && rawId.trim()) return rawId.trim()
    const isDetailRoute = route.matched?.some((record) => /\/:id(?:[/?*+]|$)/.test(record.path)) ?? false
    return isDetailRoute ? m.actions_view() : undefined
  })

  const breadcrumbs = computed<NavBreadcrumbItem[]>(() =>
    findNavBreadcrumbTrail(navGroups.value, extraRoutes.value, route?.path ?? '/', detailTitle.value),
  )

  const activeSectionTitle = computed<string>(() => breadcrumbs.value.at(-1)?.title ?? m.nav_overview())

  const openMap = useStorage<Record<string, boolean>>(NAV_OPEN_STORAGE_KEY, {})

  function ensureActiveAncestorsExpanded(currentPath: string) {
    const activeAncestors = collectActiveAncestorIds(navGroups.value, currentPath)
    if (activeAncestors.length === 0) return

    let changed = false
    const next = { ...openMap.value }
    for (const id of activeAncestors) {
      if (next[id] !== true) {
        next[id] = true
        changed = true
      }
    }
    if (changed) {
      openMap.value = next
    }
  }

  watch(
    () => [route?.path ?? '/', navGroups.value] as const,
    ([path]) => {
      ensureActiveAncestorsExpanded(path)
    },
    { immediate: true },
  )

  function isRouteActive(targetTo?: string, matchPaths?: readonly string[]): boolean {
    return isNavRouteActive(route?.path ?? '/', targetTo, matchPaths)
  }

  function isItemActive(item: ResolvedNavItem): boolean {
    return hasActiveNavDescendant(item, route?.path ?? '/')
  }

  function isNodeOpen(item: ResolvedNavItem): boolean {
    const stored = openMap.value[item.id]
    return stored !== undefined ? stored : item.defaultOpen
  }

  function setNodeOpen(id: string, open: boolean) {
    openMap.value = { ...openMap.value, [id]: open }
  }

  return {
    navGroups,
    allNavItems,
    breadcrumbs,
    activeSectionTitle,
    isRouteActive,
    isItemActive,
    isNodeOpen,
    setNodeOpen,
  }
}
