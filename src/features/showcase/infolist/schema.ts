import { h } from 'vue'
import { CheckCircle2, Globe, ShieldCheck } from '@lucide/vue'
import {
  CodeEntry,
  ColorEntry,
  CustomEntry,
  IconEntry,
  ImageEntry,
  InfoGrid,
  InfoSection,
  InfoTab,
  InfoTabs,
  KeyValueEntry,
  RepeatableEntry,
  TextEntry,
  type InfolistNodeInput,
} from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import type { ShowcaseOrderRecord } from '../types'

type ShowcaseLineItem = ShowcaseOrderRecord['lineItems'][number]

export function buildInfolistShowcaseSchema(): InfolistNodeInput<ShowcaseOrderRecord>[] {
  return [
    InfoSection.make<ShowcaseOrderRecord>('基础条目与富媒体展示 (Text / Icon / Image / Color)')
      .description('展示 Copyable、Badge、StatusDot、货币、相对时间、单图/多图叠加与颜色块')
      .collapsible()
      .defaultOpen()
      .columns(3)
      .schema([
        TextEntry.make<ShowcaseOrderRecord, 'orderNo'>('orderNo')
          .label('单据编号 (Copyable + Link)')
          .mono()
          .copyable()
          .to((r) => r.portalUrl),
        TextEntry.make<ShowcaseOrderRecord, 'status'>('status')
          .label('发布状态 (StatusDot + Badge)')
          .statusDot((val) => (val === 'published' ? 'success' : 'neutral'))
          .badge({
            variant: (val) => (val === 'published' ? 'default' : 'secondary'),
            label: (val) => (val === 'published' ? '已发布' : '已归档'),
          }),
        IconEntry.make<ShowcaseOrderRecord, 'verified'>('verified')
          .label('实名核验状态 (IconEntry)')
          .boolean()
          .valueLabel((v) => (v ? '已通过风控核验' : '未核验')),
        TextEntry.make<ShowcaseOrderRecord, 'amountCents'>('amountCents')
          .label('结算总额 (Money)')
          .money({ cents: true, currency: 'CNY' }),
        TextEntry.make<ShowcaseOrderRecord, 'createdAt'>('createdAt')
          .label('创建时间 (Since)')
          .dateTime()
          .since(),
        ColorEntry.make<ShowcaseOrderRecord>('brandColor')
          .label('主题识别色 (ColorEntry)')
          .showLabel()
          .copyable('hover'),
        ImageEntry.make<ShowcaseOrderRecord, 'coverUrl'>('coverUrl')
          .label('主封面图 (单图)')
          .fallback('NO IMG')
          .circular(false)
          .avatarSize('lg'),
        ImageEntry.make<ShowcaseOrderRecord, 'galleryUrls'>('galleryUrls')
          .label('图集预览 (多图堆叠 +N)')
          .stacked()
          .circular()
          .limit(3)
          .avatarSize('sm'),
        TextEntry.make<ShowcaseOrderRecord, 'tags'>('tags')
          .label('标签列表 (limitList)')
          .badge()
          .limitList(2),
        TextEntry.make<ShowcaseOrderRecord, 'summary'>('summary')
          .label('文本截断提示 (limit)')
          .limit(24)
          .columnSpan('full'),
      ]),
    InfoGrid.make<ShowcaseOrderRecord>(2).schema([
      InfoSection.make<ShowcaseOrderRecord>('环境键值对 (KeyValueEntry)')
        .columns(1)
        .schema([
          KeyValueEntry.make<ShowcaseOrderRecord>('environment')
            .label('运行环境参数')
            .keyLabel('参数键')
            .valueLabel('配置值'),
        ]),
      InfoSection.make<ShowcaseOrderRecord>('代码快照与自定义渲染 (CodeEntry + CustomEntry)')
        .columns(1)
        .schema([
          CodeEntry.make<ShowcaseOrderRecord>('webhookPayload')
            .label('Webhook 负载')
            .language('json')
            .copyable(),
          CustomEntry.make<ShowcaseOrderRecord, 'healthScore'>('healthScore')
            .label('服务健康评分 (CustomEntry)')
            .render((_record, val) =>
              h('div', { class: 'flex items-center gap-2' }, [
                h(ShieldCheck, { class: 'size-4 text-primary' }),
                h('span', { class: 'font-semibold tabular-nums' }, `${String(val ?? 0)} / 100`),
                h(Badge, { variant: Number(val) >= 90 ? 'secondary' : 'outline' }, () =>
                  Number(val) >= 90 ? '健康' : '观察中',
                ),
              ]),
            ),
        ]),
    ]),
    InfoTabs.make<ShowcaseOrderRecord>().tabs([
      InfoTab.make<ShowcaseOrderRecord>('table-repeatable')
        .label('子项明细表格 (Table Mode)')
        .columns(1)
        .schema([
          RepeatableEntry.make<ShowcaseOrderRecord, ShowcaseLineItem>('lineItems')
            .label('明细清单 (layout: table)')
            .layout('table')
            .tableColumns([
              { key: 'sku', label: 'SKU' },
              { key: 'title', label: '商品名称' },
              { key: 'qty', label: '数量', align: 'end' },
              { key: 'subtotalCents', label: '小计 (分)', align: 'end' },
            ])
            .schema([
              TextEntry.make<ShowcaseLineItem, 'sku'>('sku').label('SKU').mono(),
              TextEntry.make<ShowcaseLineItem, 'title'>('title').label('商品名称'),
              TextEntry.make<ShowcaseLineItem, 'qty'>('qty').label('数量').numeric().align('end'),
              TextEntry.make<ShowcaseLineItem, 'subtotalCents'>('subtotalCents')
                .label('小计')
                .money({ cents: true, currency: 'CNY' })
                .align('end'),
            ]),
        ]),
      InfoTab.make<ShowcaseOrderRecord>('cards-repeatable')
        .label('子项明细卡片 (Cards Mode)')
        .columns(1)
        .schema([
          RepeatableEntry.make<ShowcaseOrderRecord, ShowcaseLineItem>('lineItems')
            .label('明细清单 (layout: cards)')
            .layout('cards')
            .columns(2)
            .schema([
              TextEntry.make<ShowcaseLineItem, 'sku'>('sku').label('SKU').mono().copyable('hover'),
              TextEntry.make<ShowcaseLineItem, 'title'>('title').label('名称').icon(Globe),
              TextEntry.make<ShowcaseLineItem, 'qty'>('qty').label('数量').numeric(),
              TextEntry.make<ShowcaseLineItem, 'subtotalCents'>('subtotalCents')
                .label('小计')
                .icon(CheckCircle2)
                .money({ cents: true, currency: 'CNY' }),
            ]),
        ]),
    ]),
  ]
}
