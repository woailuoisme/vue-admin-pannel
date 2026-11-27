import { h } from 'vue'
import { CheckCircle2, Globe, ShieldCheck } from '@lucide/vue'
import {
  codeEntry,
  colorEntry,
  customEntry,
  iconEntry,
  imageEntry,
  infoGrid,
  infoSection,
  infoTabs,
  keyValueEntry,
  repeatableEntry,
  textEntry,
  type InfolistNode,
} from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import type { ShowcaseOrderRecord } from '../types'

export function buildInfolistShowcaseSchema(): InfolistNode<ShowcaseOrderRecord>[] {
  return [
    infoSection<ShowcaseOrderRecord>({
      heading: '基础条目与富媒体展示 (Text / Icon / Image / Color)',
      description: '展示 Copyable、Badge、StatusDot、货币、相对时间、单图/多图叠加与颜色块',
      collapsible: true,
      defaultOpen: true,
      columns: 3,
      children: [
        textEntry<ShowcaseOrderRecord>({
          name: 'orderNo',
          label: '单据编号 (Copyable + Link)',
          mono: true,
          copyable: true,
          to: (r) => r.portalUrl,
        }),
        textEntry<ShowcaseOrderRecord>({
          name: 'status',
          label: '发布状态 (StatusDot + Badge)',
          statusDot: (val) => (val === 'published' ? 'success' : 'neutral'),
          badge: {
            variant: (val) => (val === 'published' ? 'default' : 'secondary'),
            label: (val) => (val === 'published' ? '已发布' : '已归档'),
          },
        }),
        iconEntry<ShowcaseOrderRecord>({
          name: 'verified',
          label: '实名核验状态 (IconEntry)',
          boolean: true,
          valueLabel: (v) => (v ? '已通过风控核验' : '未核验'),
        }),
        textEntry<ShowcaseOrderRecord>({
          name: 'amountCents',
          label: '结算总额 (Money)',
          money: { cents: true, currency: 'CNY' },
        }),
        textEntry<ShowcaseOrderRecord>({
          name: 'createdAt',
          label: '创建时间 (Since)',
          dateTime: true,
          since: true,
        }),
        colorEntry<ShowcaseOrderRecord>({
          name: 'brandColor',
          label: '主题识别色 (ColorEntry)',
          showLabel: true,
          copyable: 'hover',
        }),
        imageEntry<ShowcaseOrderRecord>({
          name: 'coverUrl',
          label: '主封面图 (单图)',
          fallback: 'NO IMG',
          circular: false,
          avatarSize: 'lg',
        }),
        imageEntry<ShowcaseOrderRecord>({
          name: 'galleryUrls',
          label: '图集预览 (多图堆叠 +N)',
          stacked: true,
          circular: true,
          limit: 3,
          avatarSize: 'sm',
        }),
        textEntry<ShowcaseOrderRecord>({
          name: 'tags',
          label: '标签列表 (limitList)',
          badge: true,
          limitList: 2,
        }),
        textEntry<ShowcaseOrderRecord>({
          name: 'summary',
          label: '文本截断提示 (limit)',
          limit: 24,
          columnSpan: 'full',
        }),
      ],
    }),
    infoGrid<ShowcaseOrderRecord>({
      columns: 2,
      children: [
        infoSection<ShowcaseOrderRecord>({
          heading: '环境键值对 (KeyValueEntry)',
          columns: 1,
          children: [
            keyValueEntry<ShowcaseOrderRecord>({
              name: 'environment',
              label: '运行环境参数',
              keyLabel: '参数键',
              valueLabel: '配置值',
            }),
          ],
        }),
        infoSection<ShowcaseOrderRecord>({
          heading: '代码快照与自定义渲染 (CodeEntry + CustomEntry)',
          columns: 1,
          children: [
            codeEntry<ShowcaseOrderRecord>({
              name: 'webhookPayload',
              label: 'Webhook 负载',
              language: 'json',
              copyable: true,
            }),
            customEntry<ShowcaseOrderRecord>({
              name: 'healthScore',
              label: '服务健康评分 (CustomEntry)',
              render: (_record, val) =>
                h('div', { class: 'flex items-center gap-2' }, [
                  h(ShieldCheck, { class: 'size-4 text-primary' }),
                  h('span', { class: 'font-semibold tabular-nums' }, `${String(val ?? 0)} / 100`),
                  h(Badge, { variant: Number(val) >= 90 ? 'secondary' : 'outline' }, () =>
                    Number(val) >= 90 ? '健康' : '观察中',
                  ),
                ]),
            }),
          ],
        }),
      ],
    }),
    infoTabs<ShowcaseOrderRecord>({
      tabs: [
        {
          key: 'table-repeatable',
          label: '子项明细表格 (Table Mode)',
          columns: 1,
          children: [
            repeatableEntry<ShowcaseOrderRecord>({
              name: 'lineItems',
              label: '明细清单 (layout: table)',
              layout: 'table',
              tableColumns: [
                { key: 'sku', label: 'SKU' },
                { key: 'title', label: '商品名称' },
                { key: 'qty', label: '数量', align: 'end' },
                { key: 'subtotalCents', label: '小计 (分)', align: 'end' },
              ],
              schema: [
                textEntry({ name: 'sku', label: 'SKU', mono: true }),
                textEntry({ name: 'title', label: '商品名称' }),
                textEntry({ name: 'qty', label: '数量', numeric: true, align: 'end' }),
                textEntry({
                  name: 'subtotalCents',
                  label: '小计',
                  money: { cents: true, currency: 'CNY' },
                  align: 'end',
                }),
              ],
            }),
          ],
        },
        {
          key: 'cards-repeatable',
          label: '子项明细卡片 (Cards Mode)',
          columns: 1,
          children: [
            repeatableEntry<ShowcaseOrderRecord>({
              name: 'lineItems',
              label: '明细清单 (layout: cards)',
              layout: 'cards',
              columns: 2,
              schema: [
                textEntry({ name: 'sku', label: 'SKU', mono: true, copyable: 'hover' }),
                textEntry({ name: 'title', label: '名称', icon: Globe }),
                textEntry({ name: 'qty', label: '数量', numeric: true }),
                textEntry({
                  name: 'subtotalCents',
                  label: '小计',
                  icon: CheckCircle2,
                  money: { cents: true, currency: 'CNY' },
                }),
              ],
            }),
          ],
        },
      ],
    }),
  ]
}
