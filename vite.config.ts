import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import Vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'
import VueDevTools from 'vite-plugin-vue-devtools'
import Layouts from 'vite-plugin-vue-layouts-next'
import VueRouter from 'vue-router/vite'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'
import { resolve } from 'node:path'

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
            includeDependenciesRecursively: false,
            minSize: 20_000,
            groups: [
              // 基础运行时（含 Vite preload helper）：最高优先级，避免被任何懒加载业务包反向劫持
              {
                name: 'vendor-vue',
                test: /(?:[\\/]node_modules[\\/](?:vue|@vue|vue-router|pinia|vue-i18n|@intlify|@vueuse)[\\/]|vite[\\/](?:preload-helper|modulepreload-polyfill))/,
                priority: 40,
              },
              // 核心纯工具与请求鉴权层（仅匹配自身包，不吸取 MSW 等调试依赖）
              {
                name: 'vendor-utils',
                test: /[\\/]node_modules[\\/](?:zod|es-toolkit|date-fns|@date-fns|@casl|@ucast|ofetch|ufo|destr|cn)[\\/]/,
                priority: 35,
              },
              // 基础交互原语与图标（全局通用，与按需动效解耦）
              {
                name: 'vendor-ui',
                test: /[\\/]node_modules[\\/](?:reka-ui|@internationalized|vue-sonner|class-variance-authority|clsx|@floating-ui|aria-hidden|defu|ohash)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]@lucide[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-tanstack',
                test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
                priority: 30,
              },
              // 以下均为特定页面/弹层按需加载的重型依赖，禁止递归抓取公共底座
              {
                name: 'vendor-motion',
                test: /[\\/]node_modules[\\/](?:motion-v|motion-dom|framer-motion|motion-utils|hey-listen)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-tiptap',
                test: /[\\/]node_modules[\\/](?:@tiptap|prosemirror-[^\\/]+|marked|linkifyjs|orderedmap|rope-sequence|w3c-keyname)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-unovis',
                test: /[\\/]node_modules[\\/](?:@unovis|d3-[^\\/]+|lodash-es|striptags|stylis|throttle-debounce)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-shiki-core',
                test: /[\\/]node_modules[\\/](?:@shikijs[\\/](?:core|engine-javascript|primitive|types|vscode-textmate)|shiki[\\/]dist[\\/]core|oniguruma-(?:parser|to-es))[\\/]/,
                priority: 35,
              },
              {
                name: 'vendor-maplibre',
                test: /[\\/]node_modules[\\/]maplibre-gl[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-faker',
                test: /[\\/]node_modules[\\/]@faker-js[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-msw',
                test: /[\\/]node_modules[\\/](?:msw|@msw|@mswjs|@open-draft|mutative|outvariant|rettime|tldts|tldts-core|tough-cookie|until-async|is-node-process|cookie)[\\/]/,
                priority: 25,
              },
            ],
          },
        },
      },
    },
    plugins: [
      VueRouter({
        dts: 'src/types/typed-router.d.ts',
        caseSensitive: true,
      }),
      Vue(),
      VueI18nPlugin({
        include: [resolve(import.meta.dirname, './src/locales/*.ts')],
        exclude: [resolve(import.meta.dirname, './src/locales/index.ts')],
        runtimeOnly: true,
        compositionOnly: true,
        fullInstall: false,
      }),
      ...(process.env.VITEST ? [] : [VueDevTools()]),
      Layouts({
        dts: 'src/types/layouts.d.ts',
      }),
      tailwindcss(),
    ],
  }
})
