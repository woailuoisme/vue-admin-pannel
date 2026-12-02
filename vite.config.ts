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
      chunkSizeWarningLimit: 1500,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-vue',
                test: /[\\/]node_modules[\\/](?:vue|vue-router|pinia|vue-i18n|@vueuse|@vue)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-tanstack',
                test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]@lucide[\\/]/,
                priority: 28,
              },
              {
                name: 'vendor-ui',
                test: /[\\/]node_modules[\\/](?:reka-ui|motion-v|vue-sonner|class-variance-authority)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-utils',
                test: /[\\/]node_modules[\\/](?:zod|es-toolkit|date-fns|@date-fns|@casl|ofetch|cn)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-shiki-core',
                test: /[\\/]node_modules[\\/](?:@shikijs[\\/](?:core|engine-javascript|types|vscode-textmate)|shiki[\\/]dist[\\/]core)[\\/]/,
                priority: 35,
              },
              {
                name: 'vendor-tiptap',
                test: /[\\/]node_modules[\\/](?:@tiptap|prosemirror)/,
                priority: 35,
              },
              {
                name: 'vendor-unovis',
                test: /[\\/]node_modules[\\/](?:@unovis|d3-)/,
                priority: 35,
              },
              {
                name: 'vendor-maplibre',
                test: /[\\/]node_modules[\\/]maplibre-gl[\\/]/,
                priority: 35,
              },
              {
                name: 'vendor-faker',
                test: /[\\/]node_modules[\\/]@faker-js[\\/]/,
                priority: 35,
              },
              {
                name: 'vendor-msw',
                test: /[\\/]node_modules[\\/](?:msw|@mswjs|@msw)[\\/]/,
                priority: 35,
              },
            ],
          },
        },
      },
    },
    plugins: [
      VueRouter({
        dts: 'src/types/typed-router.d.ts',
      }),
      Vue(),
      ...(process.env.VITEST ? [] : [VueDevTools()]),
      Layouts({
        dts: 'src/types/layouts.d.ts',
      }),
      tailwindcss(),
    ],
  }
})
