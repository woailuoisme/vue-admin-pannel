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
import { i18n } from '@/locales'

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
          title: () => i18n.global.t('nav.overview'),
          to: '/',
          icon: LayoutDashboard,
        },
        {
          id: 'catalog',
          title: () => i18n.global.t('nav.catalog'),
          icon: Boxes,
          defaultOpen: true,
          children: [
            { id: 'categories', resource: 'categories' },
            { id: 'products', resource: 'products' },
          ],
        },
        {
          id: 'sales',
          title: () => i18n.global.t('nav.sales'),
          icon: ShoppingCart,
          defaultOpen: true,
          children: [{ id: 'orders', resource: 'orders' }],
        },
        {
          id: 'system',
          title: () => i18n.global.t('nav.system'),
          icon: ShieldCheck,
          defaultOpen: false,
          children: [{ id: 'users', resource: 'users' }],
        },
        {
          id: 'showcase-root',
          title: () => i18n.global.t('nav.showcase'),
          icon: Layers,
          badge: 7,
          defaultOpen: false,
          children: [
            {
              id: 'showcase-form',
              title: () => i18n.global.t('nav.showcaseForm'),
              to: '/showcase/form',
              icon: FileText,
            },
            {
              id: 'showcase-infolist',
              title: () => i18n.global.t('nav.showcaseInfolist'),
              to: '/showcase/infolist',
              icon: ListChecks,
            },
            {
              id: 'showcase-map',
              title: () => i18n.global.t('nav.showcaseMap'),
              to: '/showcase/map',
              icon: MapIcon,
            },
            {
              id: 'showcase-table',
              title: () => i18n.global.t('nav.showcaseTable'),
              to: '/showcase/table',
              icon: Table2,
            },
            {
              id: 'showcase-widget',
              title: () => i18n.global.t('nav.showcaseWidget'),
              to: '/showcase/widget',
              icon: BarChart3,
            },
            {
              id: 'showcase-graph',
              title: () => i18n.global.t('nav.showcaseGraph'),
              to: '/showcase/graph',
              icon: Network,
            },
            {
              id: 'showcase-realtime',
              title: () => i18n.global.t('nav.showcaseRealtime'),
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
      title: () => i18n.global.t('nav.profile'),
      to: '/profile',
      icon: User,
    },
    {
      id: 'notifications',
      title: () => i18n.global.t('nav.notifications'),
      to: '/notifications',
      icon: Bell,
    },
    {
      id: 'forbidden',
      title: () => i18n.global.t('auth.forbiddenTitle'),
      to: '/403',
      icon: ShieldAlert,
      searchable: false,
    },
  ],
}
