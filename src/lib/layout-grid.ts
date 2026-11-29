export type GridColumnCount = 1 | 2 | 3 | 4 | 5 | 6

export interface ResponsiveGridColumns {
  default?: GridColumnCount
  sm?: GridColumnCount
  md?: GridColumnCount
  lg?: GridColumnCount
  xl?: GridColumnCount
}

export type LayoutGridColumns = GridColumnCount | ResponsiveGridColumns
export type LayoutColumnSpan = 1 | 2 | 3 | 4 | 'full'

const DEFAULT_CONTAINER_COLS: Record<GridColumnCount, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 @sm:grid-cols-2',
  3: 'grid-cols-1 @sm:grid-cols-2 @xl:grid-cols-3',
  4: 'grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-4',
  5: 'grid-cols-1 @sm:grid-cols-2 @xl:grid-cols-3 @2xl:grid-cols-5',
  6: 'grid-cols-1 @sm:grid-cols-2 @xl:grid-cols-3 @2xl:grid-cols-6',
}

const BASE_GRID_COLS: Record<GridColumnCount, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
}

const SM_CONTAINER_GRID_COLS: Record<GridColumnCount, string> = {
  1: '@sm:grid-cols-1',
  2: '@sm:grid-cols-2',
  3: '@sm:grid-cols-3',
  4: '@sm:grid-cols-4',
  5: '@sm:grid-cols-5',
  6: '@sm:grid-cols-6',
}

const MD_CONTAINER_GRID_COLS: Record<GridColumnCount, string> = {
  1: '@md:grid-cols-1',
  2: '@md:grid-cols-2',
  3: '@md:grid-cols-3',
  4: '@md:grid-cols-4',
  5: '@md:grid-cols-5',
  6: '@md:grid-cols-6',
}

const LG_CONTAINER_GRID_COLS: Record<GridColumnCount, string> = {
  1: '@lg:grid-cols-1',
  2: '@lg:grid-cols-2',
  3: '@lg:grid-cols-3',
  4: '@lg:grid-cols-4',
  5: '@lg:grid-cols-5',
  6: '@lg:grid-cols-6',
}

const XL_CONTAINER_GRID_COLS: Record<GridColumnCount, string> = {
  1: '@xl:grid-cols-1',
  2: '@xl:grid-cols-2',
  3: '@xl:grid-cols-3',
  4: '@xl:grid-cols-4',
  5: '@xl:grid-cols-5',
  6: '@xl:grid-cols-6',
}

/**
 * 基于 Tailwind v4 容器查询（`@container`）的响应式网格列数解析，
 * 确保表单与信息列表在弹窗 / 抽屉等窄容器中自动适配折行。
 */
export function resolveGridColumnsClass(columns?: LayoutGridColumns): string {
  if (!columns) return 'grid-cols-1'
  if (typeof columns === 'number') return DEFAULT_CONTAINER_COLS[columns]

  const classes: string[] = [BASE_GRID_COLS[columns.default ?? 1]]
  if (columns.sm) classes.push(SM_CONTAINER_GRID_COLS[columns.sm])
  if (columns.md) classes.push(MD_CONTAINER_GRID_COLS[columns.md])
  if (columns.lg) classes.push(LG_CONTAINER_GRID_COLS[columns.lg])
  if (columns.xl) classes.push(XL_CONTAINER_GRID_COLS[columns.xl])
  return classes.join(' ')
}

export function resolveSpanClass(span?: LayoutColumnSpan): string {
  switch (span) {
    case 'full':
      return 'col-span-full'
    case 2:
      return '@sm:col-span-2'
    case 3:
      return '@xl:col-span-3'
    case 4:
      return '@2xl:col-span-4'
    default:
      return ''
  }
}

export function resolveLabel(value: string | (() => string) | undefined): string {
  if (!value) return ''
  return typeof value === 'function' ? value() : value
}

export function resolveReactiveOpt<T, TContext>(opt: T | ((ctx: TContext) => T), ctx: TContext): T {
  return typeof opt === 'function' ? (opt as (c: TContext) => T)(ctx) : opt
}
