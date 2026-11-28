import { h } from 'vue'
import {
  AlertTriangle,
  Box,
  Layers,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Tag,
  Wand2,
} from '@lucide/vue'
import { z } from 'zod'
import { notify } from '@/components/notification'
import {
  builderField,
  checkboxField,
  checkboxList,
  codeEditor,
  colorPicker,
  combobox,
  customField,
  datePicker,
  fileUpload,
  formCallout,
  formFieldset,
  formFlex,
  formGrid,
  formSection,
  formTabs,
  formWizard,
  hiddenField,
  keyValueField,
  markdownEditor,
  numberInput,
  radioField,
  repeater,
  richEditor,
  selectField,
  sliderField,
  tagsInput,
  textarea,
  textInput,
  toggle,
  toggleButtons,
  type BuilderFieldValueItem,
  type DateRangeValue,
  type FormSchemaNode,
  type FormValues,
  type SelectOption,
  type UploadedFileItem,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'

export interface FormShowcaseValues extends FormValues {
  title: string
  skuPrefix: string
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
  contentBlocks: BuilderFieldValueItem[]
  ratingScore: number
  internalVersion: string
  layoutTitle: string
  layoutEmail: string
  layoutDomain: string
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
    richContent:
      '<p>支持 <strong>Tiptap v3</strong> 富文本编辑、表格、任务清单与 Uppy 图片上传。</p>',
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
    layoutNotes: '用于验证 FormSection / Grid / Flex / Tabs / Wizard 的组合能力。',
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
  title: z.string().trim().min(2, { error: '标题至少需要 2 个字符' }),
  wizardOrg: z.string().trim().min(2, { error: '组织名称至少 2 个字符' }),
  discountCode: z.string().optional(),
})

const CATEGORY_OPTIONS: SelectOption[] = [
  { label: '数码硬件', value: 'electronics', description: '外设、显示器与智能设备' },
  { label: '办公家具', value: 'furniture', description: '人体工学椅与升降桌' },
  { label: '软件订阅', value: 'software', description: 'SaaS 席位与云服务' },
]

const REGION_OPTIONS: SelectOption[] = [
  { label: '华东 (上海)', value: 'cn-east' },
  { label: '华南 (深圳)', value: 'cn-south' },
  { label: '华北 (北京)', value: 'cn-north' },
  { label: '亚太 (新加坡)', value: 'ap-sg' },
]

export function buildBasicFormSchema(): FormSchemaNode<FormShowcaseValues>[] {
  return [
    formSection<FormShowcaseValues>({
      heading: '文本、前缀操作与数值输入',
      description: '展示 TextInput 多种语法糖（清空/复制/密文切换/大写约束/行内动作）与 Slider',
      icon: Sparkles,
      columns: 2,
      children: [
        textInput<FormShowcaseValues>({
          name: 'title',
          label: '商品名称',
          required: true,
          clearable: true,
          copyable: true,
          placeholder: '输入产品标题...',
          maxLength: 80,
          datalist: ['Keychron Q1 Pro', 'HHKB Professional', 'LG UltraFine 27'],
        }),
        textInput<FormShowcaseValues>({
          name: 'skuPrefix',
          label: 'SKU 编码前缀',
          uppercase: true,
          prefix: '#',
          suffixAction: {
            icon: Wand2,
            tooltip: '自动生成编号',
            onClick: ({ setValue }) => {
              const suffix = String(Math.floor(100 + Math.random() * 900))
              setValue(`SKU-${suffix}`)
            },
          },
        }),
        textInput<FormShowcaseValues>({
          name: 'secretToken',
          label: 'API 访问密钥',
          type: 'password',
          revealable: true,
          copyable: true,
        }),
        numberInput<FormShowcaseValues>({
          name: 'priceYuan',
          label: '标准售价 (元)',
          min: 0,
          max: 99999,
          step: 10,
        }),
        sliderField<FormShowcaseValues>({
          name: 'discountRange',
          label: '折扣预算区间',
          range: true,
          min: 0,
          max: 100,
          step: 5,
          unit: '%',
          showValue: true,
        }),
        colorPicker<FormShowcaseValues>({
          name: 'accentColor',
          label: '主题品牌色',
          clearable: true,
          swatches: ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed'],
        }),
        textarea<FormShowcaseValues>({
          name: 'summary',
          label: '产品摘要描述',
          rows: 3,
          autosize: true,
          maxLength: 200,
          columnSpan: 'full',
        }),
      ],
    }),
    formSection<FormShowcaseValues>({
      heading: '选择器、日期与布尔交互控件',
      description:
        '展示 Select / Combobox / Radio Cards / ToggleButtons / CheckboxList / DatePicker / TagsInput',
      icon: Tag,
      columns: 2,
      children: [
        selectField<FormShowcaseValues>({
          name: 'category',
          label: '所属类目',
          options: CATEGORY_OPTIONS,
          nullableLabel: '未分类',
        }),
        combobox<FormShowcaseValues>({
          name: 'region',
          label: '首选发货区域 (Combobox)',
          options: REGION_OPTIONS,
          clearable: true,
        }),
        toggleButtons<FormShowcaseValues>({
          name: 'publishChannel',
          label: '发布渠道 (ToggleButtons)',
          options: [
            { label: 'Web 端', value: 'web' },
            { label: 'App 端', value: 'app' },
            { label: '全渠道', value: 'all' },
          ],
          colors: { web: 'primary', app: 'success', all: 'warning' },
        }),
        tagsInput<FormShowcaseValues>({
          name: 'tags',
          label: '特征标签 (TagsInput)',
          max: 6,
          suggestions: ['无线三模', 'HotSwap', 'RGB', '静音轴体', '铝合金'],
        }),
        datePicker<FormShowcaseValues>({
          name: 'publishDate',
          label: '计划上架日期',
          clearable: true,
          presets: [
            { label: '今天', value: () => new Date().toISOString().slice(0, 10) },
            { label: '2026年底', value: () => '2026-12-31' },
          ],
        }),
        datePicker<FormShowcaseValues>({
          name: 'campaignWindow',
          label: '活动时间窗 (Range)',
          mode: 'range',
          clearable: true,
        }),
        radioField<FormShowcaseValues>({
          name: 'billingTier',
          label: '计费方案 (Radio Cards)',
          cards: true,
          columns: 3,
          columnSpan: 'full',
          options: [
            { label: '基础版', value: 'starter', description: '适用于轻量团队试用' },
            { label: '专业版', value: 'pro', description: '含高级自动化与统计图表' },
            { label: '企业版', value: 'enterprise', description: '私有部署与 SLA 保障' },
          ],
        }),
        checkboxList<FormShowcaseValues>({
          name: 'capabilities',
          label: '特性开关集合 (CheckboxList)',
          columns: 2,
          searchable: true,
          bulkToggleable: true,
          columnSpan: 'full',
          options: [
            { label: 'SSR 预渲染', value: 'ssr' },
            { label: '双语国际化', value: 'i18n' },
            { label: '操作审计日志', value: 'audit' },
            { label: 'Webhook 推送', value: 'webhook' },
          ],
        }),
        toggle<FormShowcaseValues>({
          name: 'isFeatured',
          label: '首页精选推荐 (Switch)',
          inlineLabelText: '启用首页 Banner 推荐位展示',
        }),
        checkboxField<FormShowcaseValues>({
          name: 'agreePolicy',
          label: '合规确认 (Checkbox)',
          inlineLabelText: '已核验商品资质与售后承诺条款',
        }),
      ],
    }),
  ]
}

export function buildAdvancedFormSchema(): FormSchemaNode<FormShowcaseValues>[] {
  return [
    formSection<FormShowcaseValues>({
      heading: '键值对与文件上传',
      columns: 2,
      children: [
        keyValueField<FormShowcaseValues>({
          name: 'metadataPairs',
          label: '扩展元数据 (KeyValue)',
          keyLabel: '属性名',
          valueLabel: '属性值',
          reorderable: true,
        }),
        fileUpload<FormShowcaseValues>({
          name: 'attachments',
          label: '附件上传 (Uppy v6)',
          endpoint: '/uploads',
          accept: 'image/*,.pdf,.docx',
          maxSizeKb: 5120,
          multiple: true,
          imagePreview: true,
          reorderable: true,
          maxFiles: 4,
        }),
      ],
    }),
    formSection<FormShowcaseValues>({
      heading: 'Markdown、代码与富文本编辑器',
      columns: 1,
      children: [
        markdownEditor<FormShowcaseValues>({
          name: 'markdownDoc',
          label: 'Markdown 文档编辑器 (Tiptap Markdown)',
          uploadEndpoint: '/uploads',
          maxLength: 2000,
        }),
        codeEditor<FormShowcaseValues>({
          name: 'webhookSnippet',
          label: 'JSON Webhook 模板 (CodeEditor)',
          language: 'json',
          lineNumbers: true,
          copyable: true,
        }),
        richEditor<FormShowcaseValues>({
          name: 'richContent',
          label: '富文本编辑器 (Tiptap v3)',
          uploadEndpoint: '/uploads',
          enableTables: true,
          enableBubbleMenu: true,
          enableFloatingMenu: true,
        }),
      ],
    }),
    formSection<FormShowcaseValues>({
      heading: 'Repeater、Builder 多态区块与 Custom 自定义控件',
      columns: 1,
      children: [
        repeater<FormShowcaseValues>({
          name: 'milestones',
          label: '交付里程碑 (Repeater · 顶栏折叠拖拽)',
          columns: 3,
          reorderable: true,
          collapsible: true,
          cloneable: true,
          itemLabel: (idx, item) => `#${idx + 1} ${String(item.title || '未命名节点')}`,
          defaultItem: () => ({ title: '新里程碑', owner: 'Team', hours: 4 }),
          fields: [
            textInput({ name: 'title', label: '阶段名称', required: true }),
            textInput({ name: 'owner', label: '负责人' }),
            numberInput({ name: 'hours', label: '工时 (h)', min: 1 }),
          ],
        }),
        repeater<FormShowcaseValues>({
          name: 'ingredients',
          label: '规格配方清单 (Repeater · Compact 紧凑拖拽)',
          columns: 3,
          compact: true,
          reorderable: true,
          defaultItem: () => ({ name: 'New Item', quantity: 1, unit: 'cup' }),
          fields: [
            textInput({ name: 'name', label: '名称', required: true }),
            numberInput({ name: 'quantity', label: '数量', min: 1 }),
            selectField({
              name: 'unit',
              label: '单位',
              options: [
                { label: 'cup', value: 'cup' },
                { label: 'gram', value: 'gram' },
                { label: 'tbsp', value: 'tbsp' },
              ],
            }),
          ],
        }),
        builderField<FormShowcaseValues>({
          name: 'contentBlocks',
          label: '多态页面内容构建器 (Builder)',
          reorderable: true,
          collapsible: true,
          cloneable: true,
          blocks: [
            {
              type: 'hero',
              label: '头图横幅块',
              icon: Box,
              columns: 2,
              defaultData: () => ({ heading: '横幅标题', badge: 'HOT' }),
              fields: [
                textInput({ name: 'heading', label: '主标题' }),
                textInput({ name: 'badge', label: '角标文本' }),
              ],
            },
            {
              type: 'notice',
              label: '提示横条块',
              icon: Megaphone,
              columns: 1,
              defaultData: () => ({ content: '默认公告提示内容' }),
              fields: [textarea({ name: 'content', label: '公告内容', rows: 2 })],
            },
          ],
        }),
        customField<FormShowcaseValues>({
          name: 'ratingScore',
          label: '自定义评分器 (CustomField)',
          render: ({ value, setValue, invalid }) => {
            const score = Number(value ?? 0)
            return h('div', { class: 'flex flex-wrap items-center gap-2' }, [
              ...[1, 2, 3, 4, 5].map((star) =>
                h(
                  Button,
                  {
                    type: 'button',
                    variant: star <= score ? 'secondary' : 'outline',
                    size: 'xs',
                    class: cn(star <= score && 'border-primary bg-primary/10 text-primary'),
                    onClick: () => setValue(star),
                  },
                  () => `${star} 星`,
                ),
              ),
              h(Badge, { variant: invalid ? 'destructive' : 'secondary' }, () => `${score} / 5`),
            ])
          },
        }),
        hiddenField<FormShowcaseValues>({ name: 'internalVersion' }),
      ],
    }),
  ]
}

export function buildLayoutFormSchema(): FormSchemaNode<FormShowcaseValues>[] {
  return [
    formCallout<FormShowcaseValues>({
      title: '布局组合提示 (FormCallout)',
      description:
        '可通过 FormGrid、FormFlex、FormFieldset、FormSection、FormTabs 与 FormWizard 自由编排任意嵌套表单。',
      icon: Layers,
    }),
    formSection<FormShowcaseValues>({
      heading: '可折叠 Section 与 Fieldset + Flex 横向布局',
      collapsible: true,
      defaultOpen: true,
      columns: 1,
      children: [
        formGrid<FormShowcaseValues>({
          columns: { default: 1, md: 3 },
          children: [
            textInput({ name: 'layoutTitle', label: '应用标题' }),
            textInput({ name: 'layoutEmail', label: '联系邮箱', type: 'email' }),
            textInput({ name: 'layoutDomain', label: '绑定域名' }),
          ],
        }),
        formFieldset<FormShowcaseValues>({
          label: 'Flex 自适应横向编排',
          columns: 1,
          children: [
            formFlex<FormShowcaseValues>({
              from: 'sm',
              gap: 'md',
              children: [
                selectField({ name: 'category', label: '分类', options: CATEGORY_OPTIONS }),
                selectField({ name: 'region', label: '区域', options: REGION_OPTIONS }),
              ],
            }),
          ],
        }),
      ],
    }),
    formTabs<FormShowcaseValues>({
      tabs: [
        {
          key: 'general',
          label: '基础信息卡',
          badge: '2',
          columns: 2,
          children: [
            textInput({ name: 'layoutTitle', label: '站点显示名' }),
            textInput({ name: 'layoutDomain', label: '主域名' }),
          ],
        },
        {
          key: 'notes',
          label: '附加备注卡',
          columns: 1,
          children: [textarea({ name: 'layoutNotes', label: '配置备注', rows: 3 })],
        },
      ],
    }),
    formWizard<FormShowcaseValues>({
      submitLabel: '完成向导校验',
      steps: [
        {
          key: 'org',
          label: '1. 组织信息',
          description: '校验组织名称至少 2 个字符',
          validateFields: ['wizardOrg'],
          columns: 1,
          children: [textInput({ name: 'wizardOrg', label: '组织名称', required: true })],
        },
        {
          key: 'plan',
          label: '2. 选择版本',
          description: '挑选运行规格',
          columns: 1,
          children: [
            radioField({
              name: 'wizardPlan',
              label: '版本规格',
              inline: true,
              options: [
                { label: '标准版', value: 'standard' },
                { label: '企业版', value: 'enterprise' },
              ],
            }),
          ],
        },
        {
          key: 'confirm',
          label: '3. 确认开通',
          description: '核验并提交',
          columns: 1,
          children: [
            checkboxField({
              name: 'wizardConfirm',
              label: '确认向导配置',
              inlineLabelText: '我已核对组织与方案信息并确认执行',
            }),
          ],
        },
      ],
    }),
  ]
}

function recalcEstimatedTotal(
  cost: unknown,
  count: unknown,
  setFieldValue: (field: string, value: unknown) => void,
) {
  setFieldValue('estimatedTotal', Number(cost ?? 0) * Number(count ?? 0))
}

export function buildReactiveFormSchema(): FormSchemaNode<FormShowcaseValues>[] {
  return [
    formCallout<FormShowcaseValues>({
      title: '响应式字段联动 (Reactive Visibility & Calculated Fields)',
      description: '切换开关或修改单价/数量时，关联字段自动计算、显隐或进入禁用态。',
      icon: ShieldCheck,
    }),
    formSection<FormShowcaseValues>({
      heading: '联动计算与动态显隐',
      columns: 2,
      children: [
        numberInput<FormShowcaseValues>({
          name: 'unitCost',
          label: '单价 (元)',
          min: 1,
          onValueChange: ({ value, values, setFieldValue }) =>
            recalcEstimatedTotal(value, values.unitCount, setFieldValue),
        }),
        numberInput<FormShowcaseValues>({
          name: 'unitCount',
          label: '采购数量',
          min: 1,
          onValueChange: ({ value, values, setFieldValue }) =>
            recalcEstimatedTotal(values.unitCost, value, setFieldValue),
        }),
        numberInput<FormShowcaseValues>({
          name: 'estimatedTotal',
          label: '实时估算总额（自动派生）',
          disabled: true,
        }),
        toggle<FormShowcaseValues>({
          name: 'enableDiscount',
          label: '启用优惠券码字段',
          inlineLabelText: '开启后展示下方折扣码输入框',
        }),
        textInput<FormShowcaseValues>({
          name: 'discountCode',
          label: '专属优惠码 (条件可见)',
          visible: (v) => Boolean(v.enableDiscount),
          uppercase: true,
          suffixAction: {
            label: '填入示例',
            onClick: ({ setValue }) => {
              setValue('SAVE20')
              notify.info('已填入示例优惠码 SAVE20')
            },
          },
        }),
        toggle<FormShowcaseValues>({
          name: 'lockEdits',
          label: '锁定下方备注框',
          inlineLabelText: '开启后动态禁用关联输入框',
        }),
        textarea<FormShowcaseValues>({
          name: 'protectedNote',
          label: '受控备注字段',
          disabled: (v) => Boolean(v.lockEdits),
          columnSpan: 'full',
          rows: 2,
        }),
      ],
    }),
    formCallout<FormShowcaseValues>({
      title: '当前表单已被锁定保护',
      description: '当上方“锁定下方备注框”开启时，此警告条动态显露。',
      variant: 'destructive',
      icon: AlertTriangle,
      visible: (v) => Boolean(v.lockEdits),
    }),
  ]
}
