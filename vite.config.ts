import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import Vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import VueDevTools from 'vite-plugin-vue-devtools'
import Layouts from 'vite-plugin-vue-layouts-next'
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
    tailwindcss(),
  ],
})
