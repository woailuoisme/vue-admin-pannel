export { default as AppCommandPalette } from './AppCommandPalette.vue'
export { default as AppPreferencesActions } from './AppPreferencesActions.vue'
export { default as AppSidebar } from './AppSidebar.vue'
export { default as AppSidebarNavItem } from './AppSidebarNavItem.vue'
export { default as AppSidebarUserMenu } from './AppSidebarUserMenu.vue'
export { default as AppTopbar } from './AppTopbar.vue'
export { default as PageHeader } from './PageHeader.vue'
export { default as ThemePresetSwatch } from './ThemePresetSwatch.vue'
export {
  collectActiveAncestorIds,
  findNavBreadcrumbTrail,
  flattenNavLeafItems,
  hasActiveNavDescendant,
  isNavRouteActive,
  resolveNavigationTree,
  type AppNavGroupConfig,
  type AppNavNodeConfig,
  type AppNavigationSchema,
  type NavBreadcrumbItem,
  type NavFlatLeafItem,
  type NavPermissionChecker,
  type ResolvedNavGroup,
  type ResolvedNavItem,
} from './navigation'
export { provideSidebarNav, useSidebarNav, type SidebarNavContext } from './nav-context'
export { useAppNavigation } from './useAppNavigation'
export {
  isThemePreset,
  THEME_PRESETS,
  THEME_PRESET_STORAGE_KEY,
  THEME_PRESET_VALUES,
  useThemeToggle,
  type ThemeMode,
  type ThemePreset,
  type ThemePresetMeta,
} from './useThemeToggle'
