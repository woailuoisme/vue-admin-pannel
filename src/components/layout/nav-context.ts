import { inject, provide, type InjectionKey } from 'vue'
import type { ResolvedNavItem } from './navigation'

export interface SidebarNavContext {
  isRouteActive: (to?: string, matchPaths?: readonly string[]) => boolean
  isItemActive: (item: ResolvedNavItem) => boolean
  isNodeOpen: (item: ResolvedNavItem) => boolean
  setNodeOpen: (id: string, open: boolean) => void
}

export const SIDEBAR_NAV_KEY: InjectionKey<SidebarNavContext> = Symbol('sidebar-nav-context')

export function provideSidebarNav(context: SidebarNavContext) {
  provide(SIDEBAR_NAV_KEY, context)
}

export function useSidebarNav(): SidebarNavContext {
  const ctx = inject(SIDEBAR_NAV_KEY, null)
  if (!ctx) {
    throw new Error('useSidebarNav() must be used inside a provider of SIDEBAR_NAV_KEY')
  }
  return ctx
}
