import { Bell, LayoutDashboard, User } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useResourceNavigation } from '@/components/resource'

/** 聚合应用级静态导航分组与 Resource 注册表导航，供侧边栏、面包屑与命令面板共享 */
export function useAppNavigation() {
  const { t } = useI18n()

  return useResourceNavigation({
    staticGroups: () => [
      {
        key: 'overview',
        label: t('nav.overview'),
        order: 0,
        items: [{ title: t('nav.overview'), to: '/', icon: LayoutDashboard, order: 0 }],
      },
    ],
    extraRoutes: () => [
      { title: t('nav.profile'), to: '/profile', icon: User, order: 900 },
      { title: t('nav.notifications'), to: '/notifications', icon: Bell, order: 901 },
    ],
    fallbackTitle: () => t('nav.overview'),
  })
}
