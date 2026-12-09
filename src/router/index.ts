import { createRouter, createWebHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'
import { setupLayouts } from 'virtual:generated-layouts'
import { registerPermissionGuard } from './permission'
import { appScrollBehavior } from './scroll'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: setupLayouts(routes),
  scrollBehavior: appScrollBehavior,
})

registerPermissionGuard(router)

export default router
