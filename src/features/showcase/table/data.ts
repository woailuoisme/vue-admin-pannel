import { h } from 'vue'
import { CheckCircle2, Copy, Eye, Pencil, ShieldCheck, Trash2, Zap } from '@lucide/vue'
import { notify } from '@/components/notification'
import { Action } from '@/components/action'
import {
  ActionsColumn,
  BooleanColumn,
  ColorColumn,
  CustomColumn,
  CustomFilter,
  DateTimeColumn,
  IconColumn,
  ImageColumn,
  IndexColumn,
  LinkColumn,
  MoneyColumn,
  NumberColumn,
  NumberConstraint,
  ProgressColumn,
  QueryBuilder,
  RatingColumn,
  SelectColumn,
  SelectFilter,
  SelectionColumn,
  SparklineColumn,
  StatusColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
  TextConstraint,
  TextInputColumn,
  ToggleColumn,
  CheckboxColumn,
  type BulkAction,
  type DisplayImageInput,
  type TableColumnInput,
  type TableFilterInput,
  type TableGridConfig,
  type TableGroupingOption,
  type TableTabInput,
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

export function buildShowcaseTabs(): TableTabInput[] {
  return [
    TableTab.make('all').label('全部节点'),
    TableTab.make('online').label('健康运行').filter('status', 'online'),
    TableTab.make('degraded').label('负载告警').filter('status', 'degraded'),
    TableTab.make('maintenance').label('维护窗口').filter('status', 'maintenance'),
  ]
}

export function buildShowcaseFilters(): TableFilterInput[] {
  return [
    SelectFilter.make('category')
      .label('服务分类')
      .options([
        { label: '网关集群', value: '网关集群' },
        { label: '检索引擎', value: '检索引擎' },
        { label: '可观测性', value: '可观测性' },
      ]),
    TernaryFilter.make('enabled').label('调度开关'),
    TernaryFilter.make('region').label('地域归属').nullable(),
    CustomFilter.make('code')
      .label('精确编码')
      .formatChipValue((v) => `Code=${String(v)}`)
      .render(({ value, setValue }) =>
        h(Input, {
          modelValue: typeof value === 'string' ? value : '',
          placeholder: '输入如 EDGE-SH-01...',
          'onUpdate:modelValue': (val: string | number) => setValue(String(val) || undefined),
        }),
      ),
    QueryBuilder.make('qb')
      .label('高级查询构造')
      .constraints([
        NumberConstraint.make('latencyMs').label('延迟 (ms)'),
        NumberConstraint.make('capacityPct').label('负载 (%)'),
        TextConstraint.make('name').label('节点名称'),
      ]),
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

export function buildFullShowcaseColumns(
  handlers: ShowcaseColumnHandlers,
): TableColumnInput<ShowcaseServiceRow>[] {
  return [
    SelectionColumn.make<ShowcaseServiceRow>()
      .selectAllLabel(() => '全选')
      .selectRowLabel(() => '选择当前行'),
    IndexColumn.make<ShowcaseServiceRow>(),
    TextColumn.make<ShowcaseServiceRow, string>('name')
      .label('节点名称 (Leading + Copy + Desc)')
      .minSize(230)
      .sortable()
      .limit(16)
      .leading({
        image: (_val, row) => row.avatarUrl,
        fallback: (_val, row) => row.code.slice(0, 2),
        circular: false,
      })
      .copyable({ format: (r) => r.code, mode: 'hover' })
      .description((r) => `${r.code} · ${r.ownerEmail}`),
    ImageColumn.make<ShowcaseServiceRow, DisplayImageInput[]>('galleryUrls')
      .id('gallery')
      .label('多图图集 (+N Hover / 灯箱)')
      .layout('stacked')
      .circular()
      .limit(3)
      .thumbSize('sm')
      .exportable(false),
    TextColumn.make<ShowcaseServiceRow, string>('category')
      .label('分类')
      .badge({ variant: 'outline' }),
    TextColumn.make<ShowcaseServiceRow, string[]>('tags')
      .label('特性标签 (limitList)')
      .limitList(2),
    StatusColumn.make<ShowcaseServiceRow, ShowcaseServiceStatus>('status')
      .label('运行状态')
      .options({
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
      }),
    MoneyColumn.make<ShowcaseServiceRow>('monthlyCostCents')
      .label('月度成本')
      .sortable()
      .summary(['sum', 'average'])
      .exportUsing((r) => (r.monthlyCostCents / 100).toFixed(2)),
    NumberColumn.make<ShowcaseServiceRow>('latencyMs')
      .label('响应延迟')
      .sortable()
      .suffix(' ms')
      .summary(['average']),
    ProgressColumn.make<ShowcaseServiceRow>('capacityPct')
      .label('负载水位')
      .max(100)
      .lowThreshold(35)
      .showPercent(),
    RatingColumn.make<ShowcaseServiceRow>('rating')
      .label('稳定性评分')
      .reviewCount((r) => r.reviewCount),
    SparklineColumn.make<ShowcaseServiceRow>('latencyTrend')
      .label('5m 延迟趋势')
      .formatValue((v) => `${v}ms`),
    SelectColumn.make<ShowcaseServiceRow, ShowcaseServiceStatus>('status')
      .id('inlineStatus')
      .label('行内调态')
      .options([
        { label: STATUS_LABELS.online, value: 'online' },
        { label: STATUS_LABELS.degraded, value: 'degraded' },
        { label: STATUS_LABELS.maintenance, value: 'maintenance' },
      ])
      .onUpdate(async (row, next) => {
        const status = next as ShowcaseServiceStatus
        await handlers.onPatchRow(row.id, { status })
        notify.success(`已将 ${row.code} 状态更新为 ${STATUS_LABELS[status]}`)
      }),
    ToggleColumn.make<ShowcaseServiceRow>('enabled')
      .label('调度启用')
      .onUpdate((row, next) => handlers.onPatchRow(row.id, { enabled: next })),
    CheckboxColumn.make<ShowcaseServiceRow>('verified')
      .label('安全审计')
      .onUpdate((row, next) => handlers.onPatchRow(row.id, { verified: next })),
    TextInputColumn.make<ShowcaseServiceRow, number>('weightOrder')
      .label('权重 (Click-to-Edit)')
      .inputType('number')
      .validate((v) => (/^\d+$/.test(v) ? null : '请输入非负整数'))
      .onUpdate(async (row, next) => {
        await handlers.onPatchRow(row.id, { weightOrder: Number(next) })
        notify.success(`已调整 ${row.code} 权重为 ${next}`)
      }),
    DateTimeColumn.make<ShowcaseServiceRow>('updatedAt').label('最近心跳').sortable().since(),
    CustomColumn.make<ShowcaseServiceRow, string>('tierLabel')
      .label('自定义列')
      .cell(({ getValue }) =>
        h('span', { class: 'inline-flex items-center gap-1 text-xs font-medium text-primary' }, [
          h(ShieldCheck, { class: 'size-3.5 shrink-0' }),
          getValue(),
        ]),
      ),
    ActionsColumn.make<ShowcaseServiceRow>('操作').actions([
      Action.make<ShowcaseServiceRow>('inspect')
        .label('查看详情')
        .icon(Eye)
        .handler((row) => {
          notify.info(`正在查看节点 ${row.code} (${row.name})`)
        }),
      Action.make<ShowcaseServiceRow>('copy')
        .label('复制节点编码')
        .icon(Copy)
        .grouped()
        .handler((row) => {
          notify.success(`已复制 ${row.code}`)
        }),
      Action.make<ShowcaseServiceRow>('boost')
        .label('权重 +10')
        .icon(Pencil)
        .grouped()
        .handler((row) => void handlers.onPatchRow(row.id, { weightOrder: row.weightOrder + 10 })),
      Action.make<ShowcaseServiceRow>('remove')
        .label('移出演示列表')
        .icon(Trash2)
        .grouped()
        .variant('destructive')
        .handler((row) => void handlers.onDeleteRow(row.id)),
    ]),
  ]
}

export function buildVariantShowcaseColumns(): TableColumnInput<ShowcaseServiceRow>[] {
  return [
    TextColumn.make<ShowcaseServiceRow, string>('code').label('节点标识').mono().copyable('hover'),
    ImageColumn.make<ShowcaseServiceRow, string>('coverUrl')
      .label('单图方形 (Rounded + Fallback)')
      .shape('rounded')
      .aspect('square')
      .thumbSize('lg')
      .fallback('NO'),
    ImageColumn.make<ShowcaseServiceRow, string>('bannerUrl')
      .label('单图 16:9 横幅 (Video)')
      .shape('rounded')
      .aspect('video')
      .thumbSize('default'),
    ImageColumn.make<ShowcaseServiceRow, DisplayImageInput[]>('galleryUrls')
      .id('stripGallery')
      .label('多图平铺 (Strip + HoverCard)')
      .layout('strip')
      .shape('rounded')
      .limit(2)
      .thumbSize('default'),
    BooleanColumn.make<ShowcaseServiceRow>('enabled')
      .id('boolBadge')
      .label('Boolean (Badge)')
      .variant('badge')
      .trueLabel('已启用')
      .falseLabel('已暂停'),
    BooleanColumn.make<ShowcaseServiceRow>('verified')
      .id('boolIcon')
      .label('Boolean (Icon)')
      .variant('icon')
      .trueLabel('已验真')
      .falseLabel('未验真'),
    BooleanColumn.make<ShowcaseServiceRow>('enabled')
      .id('boolText')
      .label('Boolean (Text)')
      .variant('text')
      .trueLabel('在线')
      .falseLabel('离线'),
    LinkColumn.make<ShowcaseServiceRow, string>('docsUrl')
      .label('Link (URL 去协议)')
      .kind('url')
      .stripProtocol(),
    LinkColumn.make<ShowcaseServiceRow, string>('ownerEmail').label('Link (Email)').kind('email'),
    LinkColumn.make<ShowcaseServiceRow, string>('supportPhone').label('Link (Phone)').kind('phone'),
    IconColumn.make<ShowcaseServiceRow, boolean>('verified')
      .label('IconColumn')
      .boolean()
      .iconLabel((v) => (v ? '合规' : '待审')),
    ColorColumn.make<ShowcaseServiceRow, string>('accentHex').label('ColorColumn').copyable(),
    NumberColumn.make<ShowcaseServiceRow>('growthDelta')
      .label('Number (Delta %)')
      .decimals(1)
      .suffix('%')
      .delta(),
  ]
}

export function createShowcaseBulkActions(
  onBulkUpdate: (ids: readonly string[], patch: Partial<ShowcaseServiceRow>) => Promise<void>,
  onBulkDelete: (ids: readonly string[]) => Promise<void>,
): BulkAction[] {
  return [
    Action.make<readonly string[]>('enable')
      .label('批量启用调度')
      .icon(CheckCircle2)
      .handler(async (ids) => {
        await onBulkUpdate(ids, { enabled: true })
        notify.success(`已启用 ${ids.length} 个服务节点`)
      }),
    Action.make<readonly string[]>('delete')
      .label('批量移出')
      .icon(Trash2)
      .variant('destructive')
      .requiresConfirmation()
      .confirmTitle('移出所选演示节点')
      .confirmDescription(
        '将从当前演练数据集中移除已选节点，点击右上角「重置演示状态」可随时恢复。',
      )
      .handler(async (ids) => {
        await onBulkDelete(ids)
        notify.warning(`已移出 ${ids.length} 条记录`)
      }),
  ]
}
