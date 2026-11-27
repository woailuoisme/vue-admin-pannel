import { h } from 'vue'
import { CheckCircle2, Copy, Eye, Pencil, ShieldCheck, Trash2, Zap } from '@lucide/vue'
import type { ColumnDef } from '@tanstack/vue-table'
import { notify } from '@/components/notification'
import {
  actionsColumn,
  booleanColumn,
  checkboxColumn,
  colorColumn,
  customColumn,
  dateTimeColumn,
  iconColumn,
  imageColumn,
  indexColumn,
  linkColumn,
  moneyColumn,
  numberColumn,
  progressColumn,
  ratingColumn,
  selectColumn,
  selectionColumn,
  sparklineColumn,
  statusColumn,
  textColumn,
  textInputColumn,
  toggleColumn,
  type AdminTableFeatures,
  type CellImageInput,
  type CsvColumnDef,
  type TableBulkAction,
  type TableFilterConfig,
  type TableGridConfig,
  type TableGroupingOption,
  type TableTabConfig,
} from '@/components/table'
import { Input } from '@/components/ui/input'
import type { ShowcaseServiceRow, ShowcaseServiceStatus } from '../types'

export interface ShowcaseColumnHandlers {
  onPatchRow: (id: string, patch: Partial<ShowcaseServiceRow>) => Promise<void>
  onDeleteRow: (id: string) => Promise<void>
}

const STATUS_LABELS: Record<ShowcaseServiceStatus, string> = {
  online: '在线运行',
  degraded: '降级告警',
  maintenance: '计划维护',
}

export function buildShowcaseTabs(): TableTabConfig[] {
  return [
    { key: 'all', label: '全部节点' },
    { key: 'online', label: '健康运行', filterKey: 'status', value: 'online' },
    { key: 'degraded', label: '负载告警', filterKey: 'status', value: 'degraded' },
    { key: 'maintenance', label: '维护窗口', filterKey: 'status', value: 'maintenance' },
  ]
}

export function buildShowcaseFilters(): TableFilterConfig[] {
  return [
    {
      kind: 'select',
      key: 'category',
      label: '服务分类',
      options: [
        { label: '网关集群', value: '网关集群' },
        { label: '检索引擎', value: '检索引擎' },
        { label: '可观测性', value: '可观测性' },
      ],
    },
    {
      kind: 'ternary',
      key: 'enabled',
      label: '调度开关',
      mode: 'boolean',
    },
    {
      kind: 'ternary',
      key: 'region',
      label: '地域归属',
      mode: 'nullable',
    },
    {
      kind: 'custom',
      key: 'code',
      label: '精确编码',
      formatChipValue: (v) => `Code=${String(v)}`,
      render: ({ value, setValue }) =>
        h(Input, {
          modelValue: typeof value === 'string' ? value : '',
          placeholder: '输入如 EDGE-SH-01...',
          'onUpdate:modelValue': (val: string | number) => setValue(String(val) || undefined),
        }),
    },
    {
      kind: 'query-builder',
      key: 'qb',
      label: '高级查询构造',
      constraints: [
        { field: 'latencyMs', label: '延迟 (ms)', type: 'number' },
        { field: 'capacityPct', label: '负载 (%)', type: 'number' },
        { field: 'name', label: '节点名称', type: 'text' },
      ],
    },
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
        render: (r) => `¥${(r.monthlyCostCents / 100).toFixed(2)}`,
      },
      { label: '当前延迟', render: (r) => `${r.latencyMs} ms` },
      { label: '容量水位', render: (r) => `${r.capacityPct}%` },
    ],
  }
}

export function buildShowcaseExportColumns(): CsvColumnDef<ShowcaseServiceRow>[] {
  return [
    { key: 'code', header: '服务编码', accessor: (r) => r.code },
    { key: 'name', header: '节点名称', accessor: (r) => r.name },
    { key: 'category', header: '服务分类', accessor: (r) => r.category },
    { key: 'status', header: '状态', accessor: (r) => r.status },
    { key: 'monthlyCostCents', header: '月度成本(分)', accessor: (r) => r.monthlyCostCents },
    { key: 'latencyMs', header: '延迟(ms)', accessor: (r) => r.latencyMs },
  ]
}

export function buildFullShowcaseColumns(
  handlers: ShowcaseColumnHandlers,
  // eslint-disable-next-line typescript/no-explicit-any
): ColumnDef<AdminTableFeatures, ShowcaseServiceRow, any>[] {
  return [
    selectionColumn<ShowcaseServiceRow>(
      () => '全选',
      () => '选择当前行',
    ),
    indexColumn<ShowcaseServiceRow>(),
    textColumn<ShowcaseServiceRow, string>({
      accessorKey: 'name',
      header: '节点名称 (Leading + Copy + Desc)',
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
    imageColumn<ShowcaseServiceRow, CellImageInput[]>({
      id: 'gallery',
      accessorKey: 'galleryUrls',
      header: '多图图集 (+N Hover / 灯箱)',
      layout: 'stacked',
      circular: true,
      limit: 3,
      thumbSize: 'sm',
    }),
    textColumn<ShowcaseServiceRow, string>({
      accessorKey: 'category',
      header: '分类',
      badge: { variant: 'outline' },
    }),
    textColumn<ShowcaseServiceRow, string[]>({
      accessorKey: 'tags',
      header: '特性标签 (limitList)',
      limitList: 2,
    }),
    statusColumn<ShowcaseServiceRow, ShowcaseServiceStatus>({
      accessorKey: 'status',
      header: '运行状态',
      options: {
        online: {
          label: STATUS_LABELS.online,
          variant: 'outline',
          dot: 'success',
          icon: CheckCircle2,
        },
        degraded: {
          label: STATUS_LABELS.degraded,
          variant: 'secondary',
          dot: 'warning',
          icon: Zap,
        },
        maintenance: {
          label: STATUS_LABELS.maintenance,
          variant: 'destructive',
          dot: 'danger',
        },
      },
    }),
    moneyColumn<ShowcaseServiceRow, number>({
      accessorKey: 'monthlyCostCents',
      header: '月度成本',
      sortable: true,
      summary: ['sum', 'average'],
    }),
    numberColumn<ShowcaseServiceRow, number>({
      accessorKey: 'latencyMs',
      header: '响应延迟',
      sortable: true,
      suffix: ' ms',
      summary: ['average'],
    }),
    progressColumn<ShowcaseServiceRow, number>({
      accessorKey: 'capacityPct',
      header: '负载水位',
      max: 100,
      lowThreshold: 35,
      showPercent: true,
    }),
    ratingColumn<ShowcaseServiceRow, number>({
      accessorKey: 'rating',
      header: '稳定性评分',
      reviewCount: (r) => r.reviewCount,
    }),
    sparklineColumn<ShowcaseServiceRow, number[]>({
      accessorKey: 'latencyTrend',
      header: '5m 延迟趋势',
      formatValue: (v) => `${v}ms`,
    }),
    selectColumn<ShowcaseServiceRow, ShowcaseServiceStatus>({
      id: 'inlineStatus',
      accessorKey: 'status',
      header: '行内调态',
      options: [
        { label: STATUS_LABELS.online, value: 'online' },
        { label: STATUS_LABELS.degraded, value: 'degraded' },
        { label: STATUS_LABELS.maintenance, value: 'maintenance' },
      ],
      onUpdate: async (row, next) => {
        const status = next as ShowcaseServiceStatus
        await handlers.onPatchRow(row.id, { status })
        notify.success(`已将 ${row.code} 状态更新为 ${STATUS_LABELS[status]}`)
      },
    }),
    toggleColumn<ShowcaseServiceRow, boolean>({
      accessorKey: 'enabled',
      header: '调度启用',
      onUpdate: (row, next) => handlers.onPatchRow(row.id, { enabled: next }),
    }),
    checkboxColumn<ShowcaseServiceRow, boolean>({
      accessorKey: 'verified',
      header: '安全审计',
      onUpdate: (row, next) => handlers.onPatchRow(row.id, { verified: next }),
    }),
    textInputColumn<ShowcaseServiceRow, number>({
      accessorKey: 'weightOrder',
      header: '权重 (Click-to-Edit)',
      type: 'number',
      validate: (v) => (/^\d+$/.test(v) ? null : '请输入非负整数'),
      onUpdate: async (row, next) => {
        await handlers.onPatchRow(row.id, { weightOrder: Number(next) })
        notify.success(`已调整 ${row.code} 权重为 ${next}`)
      },
    }),
    dateTimeColumn<ShowcaseServiceRow, string>({
      accessorKey: 'updatedAt',
      header: '最近心跳',
      sortable: true,
      since: true,
    }),
    customColumn<ShowcaseServiceRow, string>({
      accessorKey: 'tierLabel',
      header: '自定义列',
      cell: ({ getValue }) =>
        h('span', { class: 'inline-flex items-center gap-1 text-xs font-medium text-primary' }, [
          h(ShieldCheck, { class: 'size-3.5 shrink-0' }),
          getValue(),
        ]),
    }),
    actionsColumn<ShowcaseServiceRow>({
      header: '操作',
      actions: [
        {
          key: 'inspect',
          label: '查看详情',
          icon: Eye,
          onClick: (row) => notify.info(`正在查看节点 ${row.code} (${row.name})`),
        },
        {
          key: 'copy',
          label: '复制节点编码',
          icon: Copy,
          grouped: true,
          onClick: (row) => notify.success(`已复制 ${row.code}`),
        },
        {
          key: 'boost',
          label: '权重 +10',
          icon: Pencil,
          grouped: true,
          onClick: (row) => void handlers.onPatchRow(row.id, { weightOrder: row.weightOrder + 10 }),
        },
        {
          key: 'remove',
          label: '移出演示列表',
          icon: Trash2,
          grouped: true,
          variant: 'destructive',
          onClick: (row) => void handlers.onDeleteRow(row.id),
        },
      ],
    }),
  ]
}

// eslint-disable-next-line typescript/no-explicit-any
export function buildVariantShowcaseColumns(): ColumnDef<
  AdminTableFeatures,
  ShowcaseServiceRow,
  any
>[] {
  return [
    textColumn<ShowcaseServiceRow, string>({
      accessorKey: 'code',
      header: '节点标识',
      mono: true,
      copyable: 'hover',
    }),
    imageColumn<ShowcaseServiceRow, string>({
      accessorKey: 'coverUrl',
      header: '单图方形 (Rounded + Fallback)',
      shape: 'rounded',
      aspect: 'square',
      thumbSize: 'lg',
      fallback: 'NO',
    }),
    imageColumn<ShowcaseServiceRow, string>({
      accessorKey: 'bannerUrl',
      header: '单图 16:9 横幅 (Video)',
      shape: 'rounded',
      aspect: 'video',
      thumbSize: 'default',
    }),
    imageColumn<ShowcaseServiceRow, CellImageInput[]>({
      id: 'stripGallery',
      accessorKey: 'galleryUrls',
      header: '多图平铺 (Strip + HoverCard)',
      layout: 'strip',
      shape: 'rounded',
      limit: 2,
      thumbSize: 'default',
    }),
    booleanColumn<ShowcaseServiceRow, boolean>({
      id: 'boolBadge',
      accessorKey: 'enabled',
      header: 'Boolean (Badge)',
      variant: 'badge',
      trueLabel: '已启用',
      falseLabel: '已暂停',
    }),
    booleanColumn<ShowcaseServiceRow, boolean>({
      id: 'boolIcon',
      accessorKey: 'verified',
      header: 'Boolean (Icon)',
      variant: 'icon',
      trueLabel: '已验真',
      falseLabel: '未验真',
    }),
    booleanColumn<ShowcaseServiceRow, boolean>({
      id: 'boolText',
      accessorKey: 'enabled',
      header: 'Boolean (Text)',
      variant: 'text',
      trueLabel: '在线',
      falseLabel: '离线',
    }),
    linkColumn<ShowcaseServiceRow, string>({
      accessorKey: 'docsUrl',
      header: 'Link (URL 去协议)',
      kind: 'url',
      stripProtocol: true,
    }),
    linkColumn<ShowcaseServiceRow, string>({
      accessorKey: 'ownerEmail',
      header: 'Link (Email)',
      kind: 'email',
    }),
    linkColumn<ShowcaseServiceRow, string>({
      accessorKey: 'supportPhone',
      header: 'Link (Phone)',
      kind: 'phone',
    }),
    iconColumn<ShowcaseServiceRow, boolean>({
      accessorKey: 'verified',
      header: 'IconColumn',
      boolean: true,
      label: (v) => (v ? '合规' : '待审'),
    }),
    colorColumn<ShowcaseServiceRow, string>({
      accessorKey: 'accentHex',
      header: 'ColorColumn',
      copyable: true,
    }),
    numberColumn<ShowcaseServiceRow, number>({
      accessorKey: 'growthDelta',
      header: 'Number (Delta %)',
      decimals: 1,
      suffix: '%',
      delta: true,
    }),
  ]
}

export function createShowcaseBulkActions(
  onBulkUpdate: (ids: readonly string[], patch: Partial<ShowcaseServiceRow>) => Promise<void>,
  onBulkDelete: (ids: readonly string[]) => Promise<void>,
): TableBulkAction[] {
  return [
    {
      key: 'enable',
      label: '批量启用调度',
      icon: CheckCircle2,
      handler: async (ids) => {
        await onBulkUpdate(ids, { enabled: true })
        notify.success(`已启用 ${ids.length} 个服务节点`)
      },
    },
    {
      key: 'delete',
      label: '批量移出',
      icon: Trash2,
      variant: 'destructive',
      confirmTitle: '移出所选演示节点',
      confirmDescription:
        '将从当前演练数据集中移除已选节点，点击右上角「重置演示状态」可随时恢复。',
      handler: async (ids) => {
        await onBulkDelete(ids)
        notify.warning(`已移出 ${ids.length} 条记录`)
      },
    },
  ]
}
