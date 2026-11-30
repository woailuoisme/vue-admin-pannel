import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import Vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'
import VueDevTools from 'vite-plugin-vue-devtools'
import Layouts from 'vite-plugin-vue-layouts-next'
import VueRouter from 'vue-router/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const centrifugoTarget = env.CENTRIFUGO_PROXY_TARGET || 'http://127.0.0.1:48000'
  const centrifugoWsTarget = centrifugoTarget.replace(/^http/i, 'ws')
  const centrifugoOrigin = env.CENTRIFUGO_PROXY_ORIGIN || 'http://localhost:3000'
  const centrifugoApiKey = env.CENTRIFUGO_HTTP_API_KEY || ''

  return {
    define: {
      __VUE_OPTIONS_API__: false,
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/connection/websocket': {
          target: centrifugoWsTarget,
          ws: true,
          changeOrigin: true,
          headers: {
            Origin: centrifugoOrigin,
          },
        },
        '/_centrifuge/api': {
          target: centrifugoTarget,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/_centrifuge\/api/, '/api'),
          ...(centrifugoApiKey
            ? {
                headers: {
                  'X-API-Key': centrifugoApiKey,
                },
              }
            : {}),
        },
      },
    },
    build: {
      target: 'esnext',
    },
    plugins: [
      VueRouter({
        dts: 'src/types/typed-router.d.ts',
      }),
      Vue(),
      VueDevTools(),
      Layouts({
        dts: 'src/types/layouts.d.ts',
      }),
      tailwindcss(),
    ],
  }
})
