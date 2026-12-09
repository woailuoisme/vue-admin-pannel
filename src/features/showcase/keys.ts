import { createResourceKeys } from '@/lib/query'
import type { ShowcasePreset } from './types'

const showcaseBaseKeys = createResourceKeys('showcase')

export const showcaseKeys = {
  ...showcaseBaseKeys,
  order: (preset: ShowcasePreset) => [...showcaseBaseKeys.all, 'order', preset] as const,
  map: () => [...showcaseBaseKeys.all, 'map'] as const,
  metrics: () => [...showcaseBaseKeys.all, 'metrics'] as const,
  topProgressDemo: () => [...showcaseBaseKeys.all, 'top-progress-demo'] as const,
} as const
