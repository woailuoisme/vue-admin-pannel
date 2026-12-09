import { h } from 'vue'
import { CheckCircle2, Copy, Eye, Pencil, ShieldCheck, Trash2, Zap } from '@lucide/vue'
import { defineAction } from '@/components/action'
import { notify } from '@/components/notification'
import {
  customFilter,
  defineColumns,
  numberConstraint,
  queryBuilderFilter,
  selectFilter,
  tabsFromCatalog,
  ternaryFilter,
  textConstraint,
  type BulkAction,
  type TableColumnDef,
  type TableFilterConfig,
  type TableGridConfig,
  type TableGroupingOption,
  type TableTabConfig,
} from '@/components/table'
import { Input } from '@/components/ui/input'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { formatCurrencyCents } from '@/lib/format'
import type { ShowcaseServicePatch, ShowcaseServiceRow, ShowcaseServiceStatus } from '../types'

export interface ShowcaseColumnHandlers {
  onPatchRow: (id: string, patch: ShowcaseServicePatch) => Promise<void> | void
  onDeleteRow: (id: string) => Promise<void> | void
  onCopyRow?: (row: ShowcaseServiceRow) => Promise<void> | void
}

export const SHOWCASE_STATUS_CATALOG = defineEnumCatalog<ShowcaseServiceStatus>([
  {
    value: 'online',
    label: () => '在线运行',
    tabLabel: () => '健康运行',
    variant: 'outline',
    dot: 'success',
    icon: CheckCircle2,
  },
  {
    value: 'degraded',
    label: () => '降级告警',
    tabLabel: () => '负载告警',
    variant: 'secondary',
    dot: 'warning',
    icon: Zap,
  },
  {
    value: 'maintenance',
    label: () => '计划维护',
    tabLabel: () => '维护窗口',
    variant: 'destructive',
    dot: 'danger',
  },
])

export function buildShowcaseTabs(): TableTabConfig[] {
  return tabsFromCatalog(SHOWCASE_STATUS_CATALOG, 'status', () => '全部节点')
}

export function buildShowcaseFilters(): TableFilterConfig[] {
  return [
    selectFilter('category', {
      label: '服务分类',
      options: [
        { label: '网关集群', value: '网关集群' },
        { label: '检索引擎', value: '检索引擎' },
        { label: '可观测性', value: '可观测性' },
      ],
    }),
    ternaryFilter('enabled', { label: '调度开关' }),
    ternaryFilter('region', { label: '地域归属', mode: 'nullable' }),
    customFilter('code', {
      label: '编码前缀/关键字',
      formatChipValue: (v) => `Code~${String(v)}`,
      render: ({ value, setValue }) =>
        h(Input, {
          modelValue: typeof value === 'string' ? value : '',
          placeholder: '输入如 EDGE-SH-01...',
          'onUpdate:modelValue': (val: string | number) => setValue(String(val) || undefined),
        }),
    }),
    queryBuilderFilter('qb', {
      label: '高级查询构造',
      constraints: [
        numberConstraint('latencyMs', '延迟 (ms)'),
        numberConstraint('capacityPct', '负载 (%)'),
        textConstraint('name', '节点名称'),
      ],
    }),
  ]
}

export function buildShowcaseGroupingOptions(): TableGroupingOption[] {
  return [
    { columnId: 'category', label: '按服务分类分组' },
    { columnId: 'status', label: '按运行状态分组' },
  ]
}

export function buildShowcaseGridConfig(): TableGridConfig<ShowcaseServiceRow> {
  return {
    columns: { sm: 1, md: 2, xl: 3 },
    title: (r) => r.name,
    subtitle: (r) => `${r.code} · ${r.ownerEmail}`,
    badge: (r) => r.tierLabel,
    stack: [
      {
        label: '月度成本',
        render: (r) => formatCurrencyCents(r.monthlyCostCents),
      },
      { label: '当前延迟', render: (r) => `${r.latencyMs} ms` },
      { label: '容量水位', render: (r) => `${r.capacityPct}%` },
    ],
  }
}

export function buildFullShowcaseColumns(handlers: ShowcaseColumnHandlers): TableColumnDef<ShowcaseServiceRow>[] {
  return defineColumns<ShowcaseServiceRow>((col) => [
    col.selection({
      selectAllLabel: () => '全选',
      selectRowLabel: () => '选择当前行',
    }),
    col.index(),
    col.text('name', {
      label: '节点名称 (Leading + Copy + Desc)',
      minSize: 230,
      sortable: true,
      limit: 16,
      leading: {
        image: (_val, row) => row.avatarUrl,
        fallback: (_val, row) => row.code.slice(0, 2),
        circular: false,
      },
      copyable: { format: (r) => r.code, mode: 'hover' },
      description: (r) => `${r.code} · ${r.ownerEmail}`,
    }),
    col.image('galleryUrls', {
      id: 'gallery',
      label: '多图图集 (+N Hover / 灯箱)',
      layout: 'stacked',
      circular: true,
      limit: 3,
      thumbSize: 'sm',
      exportable: false,
    }),
    col.text('category', { label: '分类', badge: { variant: 'outline' } }),
    col.text('tags', { label: '特性标签 (limitList)', limitList: 2 }),
    col.status('status', {
      label: '运行状态',
      options: SHOWCASE_STATUS_CATALOG.toColumnOptions(),
    }),
    col.money('monthlyCostCents', {
      label: '月度成本',
      sortable: true,
      summary: ['sum', 'average'],
    }),
    col.number('latencyMs', {
      label: '响应延迟',
      sortable: true,
      suffix: ' ms',
      summary: ['average'],
    }),
    col.progress('capacityPct', {
      label: '负载水位',
      max: 100,
      lowThreshold: 35,
      showPercent: true,
    }),
    col.rating('rating', {
      label: '稳定性评分',
      reviewCount: (r) => r.reviewCount,
    }),
    col.sparkline('latencyTrend', {
      label: '5m 延迟趋势',
      formatValue: (v) => `${v}ms`,
    }),
    col.select<ShowcaseServiceStatus>('status', {
      id: 'inlineStatus',
      label: '行内调态',
      exportable: false,
      options: SHOWCASE_STATUS_CATALOG.toLazyFilterOptions(),
      onUpdate: async (row, next) => {
        const status = next as ShowcaseServiceStatus
        await handlers.onPatchRow(row.id, { status })
        notify.success(`已将 ${row.code} 状态更新为 ${SHOWCASE_STATUS_CATALOG.get(status)?.label() ?? status}`)
      },
    }),
    col.toggle('enabled', {
      label: '调度启用',
      onUpdate: (row, next) => handlers.onPatchRow(row.id, { enabled: next }),
    }),
    col.checkbox('verified', {
      label: '安全审计',
      onUpdate: (row, next) => handlers.onPatchRow(row.id, { verified: next }),
    }),
    col.textInput('weightOrder', {
      label: '权重 (Click-to-Edit)',
      inputType: 'number',
      validate: (v) => (/^\d+$/.test(v) ? null : '请输入非负整数'),
      onUpdate: async (row, next) => {
        await handlers.onPatchRow(row.id, { weightOrder: Number(next) })
        notify.success(`已调整 ${row.code} 权重为 ${next}`)
      },
    }),
    col.dateTime('updatedAt', { label: '最近心跳', sortable: true, since: true }),
    col.custom('tierLabel', {
      label: '自定义列',
      cell: ({ getValue }) =>
        h('span', { class: 'inline-flex items-center gap-1 text-xs font-medium text-primary' }, [
          h(ShieldCheck, { class: 'size-3.5 shrink-0' }),
          String(getValue() ?? ''),
        ]),
    }),
    col.actions({
      label: '操作',
      actions: [
        defineAction<ShowcaseServiceRow>({
          key: 'inspect',
          label: '查看详情',
          icon: Eye,
          handler: (row) => {
            notify.info(`正在查看节点 ${row.code} (${row.name})`)
          },
        }),
        defineAction<ShowcaseServiceRow>({
          key: 'copy',
          label: '复制节点编码',
          icon: Copy,
          grouped: true,
          handler: (row) => {
            if (handlers.onCopyRow) {
              void handlers.onCopyRow(row)
            } else {
              notify.success(`已复制 ${row.code}`)
            }
          },
        }),
        defineAction<ShowcaseServiceRow>({
          key: 'boost',
          label: '权重 +10',
          icon: Pencil,
          grouped: true,
          handler: (row) => void handlers.onPatchRow(row.id, { weightOrder: row.weightOrder + 10 }),
        }),
        defineAction<ShowcaseServiceRow>({
          key: 'remove',
          label: '移出演示列表',
          icon: Trash2,
          grouped: true,
          variant: 'destructive',
          requiresConfirmation: true,
          handler: (row) => void handlers.onDeleteRow(row.id),
        }),
      ],
    }),
  ])
}

export function buildVariantShowcaseColumns(): TableColumnDef<ShowcaseServiceRow>[] {
  return defineColumns<ShowcaseServiceRow>((col) => [
    col.text('code', { label: '节点标识', mono: true, copyable: 'hover' }),
    col.image('coverUrl', {
      label: '单图方形 (Rounded + Fallback)',
      shape: 'rounded',
      aspect: 'square',
      thumbSize: 'lg',
      fallback: 'NO',
    }),
    col.image('bannerUrl', {
      label: '单图 16:9 横幅 (Video)',
      shape: 'rounded',
      aspect: 'video',
      thumbSize: 'default',
    }),
    col.image('galleryUrls', {
      id: 'stripGallery',
      label: '多图平铺 (Strip + HoverCard)',
      layout: 'strip',
      shape: 'rounded',
      limit: 2,
      thumbSize: 'default',
    }),
    col.boolean('enabled', {
      id: 'boolBadge',
      label: 'Boolean (Badge)',
      variant: 'badge',
      trueLabel: '已启用',
      falseLabel: '已暂停',
    }),
    col.boolean('verified', {
      id: 'boolIcon',
      label: 'Boolean (Icon)',
      variant: 'icon',
      trueLabel: '已验真',
      falseLabel: '未验真',
    }),
    col.boolean('enabled', {
      id: 'boolText',
      label: 'Boolean (Text)',
      variant: 'text',
      trueLabel: '在线',
      falseLabel: '离线',
    }),
    col.link('docsUrl', { label: 'Link (URL 去协议)', kind: 'url', stripProtocol: true }),
    col.link('ownerEmail', { label: 'Link (Email)', kind: 'email' }),
    col.link('supportPhone', { label: 'Link (Phone)', kind: 'phone' }),
    col.icon('verified', {
      label: 'IconColumn',
      boolean: true,
      valueLabel: (v) => (v ? '合规' : '待审'),
    }),
    col.color('accentHex', { label: 'ColorColumn', copyable: true }),
    col.number('growthDelta', {
      label: 'Number (Delta %)',
      decimals: 1,
      suffix: '%',
      delta: true,
    }),
  ])
}

export function createShowcaseBulkActions(
  onBulkUpdate: (ids: readonly string[], patch: ShowcaseServicePatch) => Promise<void>,
  onBulkDelete: (ids: readonly string[]) => Promise<void>,
): BulkAction[] {
  return [
    defineAction<readonly string[]>({
      key: 'enable',
      label: '批量启用调度',
      icon: CheckCircle2,
      handler: async (ids) => {
        await onBulkUpdate(ids, { enabled: true })
      },
    }),
    defineAction<readonly string[]>({
      key: 'delete',
      label: '批量移出',
      icon: Trash2,
      variant: 'destructive',
      requiresConfirmation: true,
      confirmTitle: '移出所选演示节点',
      confirmDescription: '将从当前演练数据集中移除已选节点，点击右上角「重置演示状态」可随时恢复。',
      handler: async (ids) => {
        await onBulkDelete(ids)
      },
    }),
  ]
}
