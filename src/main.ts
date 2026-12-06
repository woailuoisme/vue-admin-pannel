import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { isApiError } from '@/lib/api-error'
import { initI18n } from '@/locales'
import { caslPlugin } from '@/plugins/casl'

import App from './App.vue'
import router from './router'
import './style.css'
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

  initI18n()

  const app = createApp(App)

  app.use(createPinia())
  app.use(VueQueryPlugin, { queryClient })
  app.use(caslPlugin)
  app.use(router)

  await router.isReady()
  app.mount('#app')
}

void bootstrap()
