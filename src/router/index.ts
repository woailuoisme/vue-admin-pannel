import { createRouter, createWebHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'
import { setupLayouts } from 'virtual:generated-layouts'
import { registerAuthFailureRedirect } from '@/stores/auth'
import { registerPermissionGuard } from './permission'
import { appScrollBehavior } from './scroll'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: setupLayouts(routes),
  scrollBehavior: appScrollBehavior,
})

registerAuthFailureRedirect(() => {
  const current = router.currentRoute.value
  if (current.meta.public !== true && current.path !== '/login') {
    void router.replace({
      path: '/login',
      query: current.fullPath !== '/' ? { redirect: current.fullPath } : undefined,
    })
  }
})

registerPermissionGuard(router)

export default router
