import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { queryOptions } from '@tanstack/vue-query'
import { fetchOverview, overviewKeys, type OverviewRange } from './api'

export const overviewQueries = {
  detail: (range: MaybeRefOrGetter<OverviewRange>) =>
    queryOptions({
      queryKey: computed(() => overviewKeys.range(toValue(range))),
      queryFn: ({ signal }) => fetchOverview(toValue(range), signal),
    }),
}
