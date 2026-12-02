import type { ShowcasePreset } from './types'

export const showcaseKeys = {
  all: ['showcase'] as const,
  order: (preset: ShowcasePreset) => ['showcase', 'order', preset] as const,
  map: () => ['showcase', 'map'] as const,
  metrics: (seq: number) => ['showcase', 'metrics', seq] as const,
  topProgressDemo: () => ['showcase', 'top-progress-demo'] as const,
} as const
