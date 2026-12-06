import { ref } from 'vue'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'

export function useRegisterSW(_options: RegisterSWOptions = {}) {
  return {
    needRefresh: ref(false),
    offlineReady: ref(false),
    updateServiceWorker: async (_reloadPage?: boolean) => {},
  }
}
