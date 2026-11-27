import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useCan, useResourceRegistry } from '@/components/resource'
import { appNavigation } from '@/navigation'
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
  type ResolvedNavGroup,
  type ResolvedNavItem,
} from './navigation'

const NAV_OPEN_STORAGE_KEY = 'vue-admin:nav:open:v1'

function loadPersistedOpenMap(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(NAV_OPEN_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, boolean>
    }
  } catch {
    // 忽略受限存储环境错误
  }
  return {}
}

function savePersistedOpenMap(next: Record<string, boolean>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(NAV_OPEN_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 忽略受限存储环境错误
  }
}

/**
 * 聚合结构化菜单配置（src/navigation.ts）、Resource 注册表与权限控制，
 * 提供树形折叠态持久化、路由激活自动展开、完整层级面包屑与命令面板直达条目。
 */
export function useAppNavigation(schema: AppNavigationSchema = appNavigation) {
  const { t } = useI18n()
  const route = useRoute()
  const resources = useResourceRegistry()
  const { can } = useCan()

  const resolved = computed(() => resolveNavigationTree(schema, resources, can))
  const navGroups = computed<readonly ResolvedNavGroup[]>(() => resolved.value.groups)
  const extraRoutes = computed<readonly ResolvedNavItem[]>(() => resolved.value.extraRoutes)

  const allNavItems = computed<NavFlatLeafItem[]>(() =>
    flattenNavLeafItems(navGroups.value, extraRoutes.value),
  )

  const breadcrumbs = computed<NavBreadcrumbItem[]>(() =>
    findNavBreadcrumbTrail(navGroups.value, extraRoutes.value, route.path),
  )

  const activeSectionTitle = computed<string>(
    () => breadcrumbs.value.at(-1)?.title ?? t('nav.overview'),
  )

  const openMap = shallowRef<Record<string, boolean>>(loadPersistedOpenMap())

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
      savePersistedOpenMap(next)
    }
  }

  watch(
    () => [route.path, navGroups.value] as const,
    ([path]) => {
      ensureActiveAncestorsExpanded(path)
    },
    { immediate: true },
  )

  function isRouteActive(targetTo?: string, matchPaths?: readonly string[]): boolean {
    return isNavRouteActive(route.path, targetTo, matchPaths)
  }

  function isItemActive(item: ResolvedNavItem): boolean {
    return hasActiveNavDescendant(item, route.path)
  }

  function isNodeOpen(item: ResolvedNavItem): boolean {
    const stored = openMap.value[item.id]
    return stored !== undefined ? stored : item.defaultOpen
  }

  function setNodeOpen(id: string, open: boolean) {
    const next = { ...openMap.value, [id]: open }
    openMap.value = next
    savePersistedOpenMap(next)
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
