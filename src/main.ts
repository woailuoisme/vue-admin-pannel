import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { createResourcePlugin, createRestDataProvider } from '@/components/resource'
import { isApiError } from '@/lib/api-error'
import { i18n } from '@/locales'
import { appAbility, caslPlugin, createCaslAccessControlProvider } from '@/plugins/casl'
import { appResources } from '@/resources'

import App from './App.vue'
import router from './router'
import './style.css'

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

  app.use(createPinia())
  app.use(VueQueryPlugin, { queryClient })
  app.use(caslPlugin)
  app.use(
    createResourcePlugin({
      dataProvider: createRestDataProvider(),
      accessControlProvider: createCaslAccessControlProvider(appAbility),
      resources: appResources,
    }),
  )
  app.use(i18n)
  app.use(router)

  await router.isReady()
  app.mount('#app')
}

void bootstrap()
