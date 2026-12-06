import {
  BarChart3,
  Bell,
  Boxes,
  FileText,
  Layers,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  Network,
  Radio,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Table2,
  User,
} from '@lucide/vue'
import type { AppNavigationSchema } from '@/components/layout/navigation'
import { m } from '@/paraglide/messages'

/**
 * 全局应用菜单导航单一结构化配置源。
 * - 支持直接路由节点、多级 children 可折叠节点，以及 `resource` 引用（自动继承标签、路径与权限裁决）
 */
export const appNavigation: AppNavigationSchema = {
  groups: [
    {
      key: 'main',
      items: [
        {
          id: 'overview',
          title: () => m.nav_overview(),
          to: '/',
          icon: LayoutDashboard,
        },
        {
          id: 'catalog',
          title: () => m.nav_catalog(),
          icon: Boxes,
          defaultOpen: true,
          children: [
            { id: 'categories', resource: 'categories' },
            { id: 'products', resource: 'products' },
          ],
        },
        {
          id: 'sales',
          title: () => m.nav_sales(),
          icon: ShoppingCart,
          defaultOpen: true,
          children: [{ id: 'orders', resource: 'orders' }],
        },
        {
          id: 'system',
          title: () => m.nav_system(),
          icon: ShieldCheck,
          defaultOpen: false,
          children: [{ id: 'users', resource: 'users' }],
        },
        {
          id: 'showcase-root',
          title: () => m.nav_showcase(),
          icon: Layers,
          badge: 7,
          defaultOpen: false,
          children: [
            {
              id: 'showcase-form',
              title: () => m.nav_showcase_form(),
              to: '/showcase/form',
              icon: FileText,
            },
            {
              id: 'showcase-infolist',
              title: () => m.nav_showcase_infolist(),
              to: '/showcase/infolist',
              icon: ListChecks,
            },
            {
              id: 'showcase-map',
              title: () => m.nav_showcase_map(),
              to: '/showcase/map',
              icon: MapIcon,
            },
            {
              id: 'showcase-table',
              title: () => m.nav_showcase_table(),
              to: '/showcase/table',
              icon: Table2,
            },
            {
              id: 'showcase-widget',
              title: () => m.nav_showcase_widget(),
              to: '/showcase/widget',
              icon: BarChart3,
            },
            {
              id: 'showcase-graph',
              title: () => m.nav_showcase_graph(),
              to: '/showcase/graph',
              icon: Network,
            },
            {
              id: 'showcase-realtime',
              title: () => m.nav_showcase_realtime(),
              to: '/showcase/realtime',
              icon: Radio,
            },
          ],
        },
      ],
    },
  ],
  extraRoutes: [
    {
      id: 'profile',
      title: () => m.nav_profile(),
      to: '/profile',
      icon: User,
    },
    {
      id: 'notifications',
      title: () => m.nav_notifications(),
      to: '/notifications',
      icon: Bell,
    },
    {
      id: 'forbidden',
      title: () => m.auth_forbidden_title(),
      to: '/403',
      icon: ShieldAlert,
      searchable: false,
    },
  ],
}
