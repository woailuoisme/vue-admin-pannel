import { createRouter, createWebHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'
import { setupLayouts } from 'virtual:generated-layouts'
import { registerAuthFailureRedirect, useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: setupLayouts(routes),
})

registerAuthFailureRedirect(() => {
  const current = router.currentRoute.value
  if (current.meta.public !== true && current.path !== '/login') {
    void router.push({
      path: '/login',
      query: current.fullPath !== '/' ? { redirect: current.fullPath } : undefined,
    })
  }
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  await authStore.bootstrapSession()

  const isPublicRoute = to.meta.public === true

  if (!authStore.isAuthenticated && !isPublicRoute) {
    return {
      path: '/login',
      query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined,
    }
  }

  if (authStore.isAuthenticated && to.path === '/login') {
    return '/'
  }
})

export default router
