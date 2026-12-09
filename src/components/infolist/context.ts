import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'

const DETAIL_LIST_LOADING_KEY: InjectionKey<ComputedRef<boolean>> = Symbol('admin-detail-list-loading')

export function provideDetailListLoading(loading: () => boolean): ComputedRef<boolean> {
  const isLoading = computed(loading)
  provide(DETAIL_LIST_LOADING_KEY, isLoading)
  return isLoading
}

export function useDetailListLoading(): ComputedRef<boolean> {
  return inject(
    DETAIL_LIST_LOADING_KEY,
    computed(() => false),
  )
}
