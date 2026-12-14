import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { isApiError } from '@/lib/api-error'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { caslPlugin } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'

import App from './App.vue'
import router from './router'
import './styles/typography.css'
import './styles/theme/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (isApiError(error) && error.status >= 400 && error.status < 500) {
          return false
        }
        return failureCount < 1
      },
    },
  },
})

async function bootstrap() {
  if (import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK === 'true') {
    const { startMockWorker } = await import('@/mocks/browser')
    await startMockWorker()
  }

  const app = createApp(App)

  const pinia = createPinia()

  app.use(pinia)
  app.use(VueQueryPlugin, { queryClient })
  app.use(caslPlugin)
  app.use(router)

  wireAuthRuntime({
    authStore: useAuthStore(pinia),
    router,
  })

  await router.isReady()
  app.mount('#app')
}

void bootstrap()
