export const overviewKeys = {
  all: ['overview'] as const,
  range: (range: '7d' | '30d' | '90d') => ['overview', range] as const,
}
