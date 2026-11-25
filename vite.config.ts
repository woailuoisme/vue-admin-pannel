import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import Vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'
import VueDevTools from 'vite-plugin-vue-devtools'
import Layouts from 'vite-plugin-vue-layouts-next'
import svgLoader from 'vite-svg-loader'
import { VueRouterAutoImports } from 'vue-router/unplugin'
import VueRouter from 'vue-router/vite'

// https://vite.dev/config/
export default defineConfig({
  define: {
    __VUE_OPTIONS_API__: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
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
    Components({
      dts: 'src/types/components.d.ts',
      resolvers: [IconsResolver()],
    }),
    AutoImport({
      imports: ['vue', VueRouterAutoImports, 'vue-i18n', 'pinia', '@vueuse/core'],
      dirs: ['src/composables/**', 'src/stores/**', 'src/utils/**'],
      dts: 'src/types/auto-imports.d.ts',
      vueTemplate: true,
    }),
    Icons({
      autoInstall: true,
    }),
    svgLoader(),
    tailwindcss(),
  ],
})
