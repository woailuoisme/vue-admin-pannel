import { z } from 'zod'
import type { DateRangeValue, FormBlockItem, FormValues, SelectOption, UploadedFileItem } from '@/components/form'
import { decimalStringToCents } from '@/lib/format'
import { createDateRangeSchema, createEmailSchema, createUserNameSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'

export interface FormShowcaseValues extends FormValues {
  title: string
  skuPrefix: string
  urlSlug: string
  displayCurrency: string
  contactPhone: string
  secretToken: string
  category: string
  region: string
  summary: string
  priceYuan: number
  discountRange: [number, number]
  accentColor: string
  tags: string[]
  publishDate: string
  campaignWindow: DateRangeValue
  publishChannel: string
  billingTier: string
  isFeatured: boolean
  agreePolicy: boolean
  capabilities: string[]
  metadataPairs: Record<string, string>
  attachments: UploadedFileItem[]
  markdownDoc: string
  webhookSnippet: string
  richContent: string
  milestones: Array<{ title: string; owner: string; hours: number }>
  ingredients: Array<{ name: string; quantity: number; unit: string }>
  contentBlocks: FormBlockItem[]
  ratingScore: number
  internalVersion: string
  layoutTitle: string
  layoutEmail: string
  layoutDomain: string
  tabSiteTitle: string
  tabPrimaryDomain: string
  layoutNotes: string
  wizardOrg: string
  wizardPlan: string
  wizardConfirm: boolean
  enableDiscount: boolean
  unitCost: number
  unitCount: number
  estimatedTotal: number
  discountCode: string
  lockEdits: boolean
  protectedNote: string
}

export function createDefaultFormShowcaseValues(): FormShowcaseValues {
  return {
    title: 'Keychron Q1 Pro 客制化机械键盘',
    skuPrefix: 'KBD-Q1P',
    urlSlug: 'keychron-q1-pro',
    displayCurrency: '1,299.00',
    contactPhone: '138 0013 8000',
    secretToken: 'sk_test_showcase_88421',
    category: 'electronics',
    region: 'cn-east',
    summary: '全铝 CNC 机身，支持 QMK/VIA 开源改键与三模无线连接。',
    priceYuan: 1299,
    discountRange: [15, 45],
    accentColor: '#2563eb',
    tags: ['无线三模', 'HotSwap', 'PBT键帽'],
    publishDate: '2026-12-01',
    campaignWindow: { start: '2026-12-01', end: '2026-12-15' },
    publishChannel: 'web',
    billingTier: 'pro',
    isFeatured: true,
    agreePolicy: true,
    capabilities: ['ssr', 'i18n'],
    metadataPairs: { warehouse: 'CN-SHA-01', sla: '24h' },
    attachments: [
      {
        id: 'att-1',
        name: 'product-spec.pdf',
        size: 184320,
        type: 'application/pdf',
        url: 'https://example.com/product-spec.pdf',
      },
    ],
    markdownDoc: [
      '### 交付说明',
      '',
      '- [x] 支持多仓库自动路由',
      '- [ ] 附带 **TypeScript** 强类型契约',
      '',
      '| 环境 | 区域 | 延迟目标 |',
      '| --- | --- | --- |',
      '| Prod | CN-East | <= 30ms |',
      '',
      '```ts',
      'export interface UploadConfig {',
      "  endpoint: '/uploads'",
      '  maxFiles: 4',
      '}',
      '```',
    ].join('\n'),
    webhookSnippet: '{\n  "event": "order.paid",\n  "retry": 3\n}',
    richContent: '<p>支持 <strong>Tiptap v3</strong> 富文本编辑、表格、任务清单与 Uppy 图片上传。</p>',
    milestones: [
      { title: '原型设计评审', owner: 'Alice', hours: 8 },
      { title: '联调与单测验收', owner: 'Bob', hours: 12 },
    ],
    ingredients: [
      { name: 'Pumpkin Puree', quantity: 2, unit: 'cup' },
      { name: 'Heavy Cream', quantity: 1, unit: 'cup' },
    ],
    contentBlocks: [
      { type: 'hero', data: { heading: '冬季新品发布专题', badge: 'NEW' } },
      { type: 'notice', data: { content: '首周下单立享两年官方质保' } },
    ],
    ratingScore: 4,
    internalVersion: 'v2.4.0',
    layoutTitle: 'Enterprise Console',
    layoutEmail: 'ops@example.com',
    layoutDomain: 'console.example.com',
    tabSiteTitle: 'Vue Admin Production',
    tabPrimaryDomain: 'admin.example.com',
    layoutNotes: '用于验证 SectionCard / FieldSet / Tabs / FormWizard 的组合能力。',
    wizardOrg: 'Acme Cloud Tech',
    wizardPlan: 'enterprise',
    wizardConfirm: true,
    enableDiscount: true,
    unitCost: 240,
    unitCount: 3,
    estimatedTotal: 720,
    discountCode: 'VIP2026',
    lockEdits: false,
    protectedNote: '取消上方锁定开关即可继续修改此段说明。',
  }
}

export const formShowcaseValidationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(
      2,
      zMsg(() => m.validation_min_chars({ min: 2 })),
    ),
  skuPrefix: z
    .string()
    .trim()
    .min(
      2,
      zMsg(() => m.validation_min_chars({ min: 2 })),
    )
    .regex(
      /^[A-Z0-9-]+$/,
      zMsg(() => m.validation_sku_format()),
    ),
  urlSlug: z
    .string()
    .trim()
    .min(
      1,
      zMsg(() => m.validation_required()),
    )
    .regex(
      /^[a-z0-9-]+$/,
      zMsg(() => m.validation_slug_format()),
    ),
  displayCurrency: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!/^(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(val)) return false
        const cents = decimalStringToCents(val.replaceAll(',', ''))
        return Number.isFinite(cents) && cents >= 0
      },
      zMsg(() => m.validation_price_invalid()),
    ),
  contactPhone: z
    .string()
    .trim()
    .regex(
      /^\d{3} \d{4} \d{4}$/,
      zMsg(() => m.validation_phone_format()),
    ),
  campaignWindow: createDateRangeSchema(),
  layoutEmail: createEmailSchema(),
  wizardOrg: createUserNameSchema(2),
  discountCode: z.string().optional(),
})

export const CATEGORY_OPTIONS: readonly SelectOption[] = [
  { label: '数码硬件', value: 'electronics', description: '外设、显示器与智能设备' },
  { label: '办公家具', value: 'furniture', description: '人体工学椅与升降桌' },
  { label: '软件订阅', value: 'software', description: 'SaaS 席位与云服务' },
]

export const REGION_OPTIONS: readonly SelectOption[] = [
  { label: '华东 (上海)', value: 'cn-east' },
  { label: '华南 (深圳)', value: 'cn-south' },
  { label: '华北 (北京)', value: 'cn-north' },
  { label: '亚太 (新加坡)', value: 'ap-sg' },
]
