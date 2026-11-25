import { fakerZH_CN as faker } from '@faker-js/faker'
import type { CategoryRecord, OrderItemRecord, OrderRecord, ProductRecord, UserRecord } from './db'

export interface SeedDataset {
  users: UserRecord[]
  categories: CategoryRecord[]
  products: ProductRecord[]
  orders: OrderRecord[]
  orderItems: OrderItemRecord[]
}

const FAKER_SEED = 20261125

export function isoDaysAgo(daysAgo: number, hourOffset = 10, minuteOffset = 15): string {
  const date = new Date(Date.now() - daysAgo * 86_400_000)
  date.setUTCHours(hourOffset, minuteOffset, 0, 0)
  return date.toISOString()
}

function buildAnchorUsers(baseCreated: string): UserRecord[] {
  return [
    {
      id: 'usr_01',
      name: '林知夏 (Admin)',
      email: 'admin@example.com',
      password: 'Admin123!',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: isoDaysAgo(0, 8),
      createdAt: baseCreated,
      updatedAt: baseCreated,
    },
    {
      id: 'usr_02',
      name: '陈明远 (Viewer)',
      email: 'viewer@example.com',
      password: 'Viewer123!',
      role: 'viewer',
      status: 'active',
      emailVerified: true,
      lastLoginAt: isoDaysAgo(1, 9),
      createdAt: isoDaysAgo(80),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'usr_03',
      name: '苏婉晴',
      email: 'wanqing.su@example.com',
      password: 'User123!',
      role: 'viewer',
      status: 'active',
      emailVerified: true,
      lastLoginAt: isoDaysAgo(2, 14),
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: 'usr_04',
      name: '周子昂',
      email: 'ziang.zhou@example.com',
      password: 'User123!',
      role: 'viewer',
      status: 'active',
      emailVerified: false,
      lastLoginAt: isoDaysAgo(7, 16),
      createdAt: isoDaysAgo(42),
      updatedAt: isoDaysAgo(7),
    },
    {
      id: 'usr_05',
      name: '张若宁',
      email: 'ruoning.zhang@example.com',
      password: 'User123!',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: isoDaysAgo(3, 11),
      createdAt: isoDaysAgo(30),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'usr_06',
      name: '吴景行',
      email: 'jingxing.wu@example.com',
      password: 'User123!',
      role: 'viewer',
      status: 'banned',
      emailVerified: true,
      lastLoginAt: isoDaysAgo(25, 19),
      createdAt: isoDaysAgo(70),
      updatedAt: isoDaysAgo(12),
    },
  ]
}

function createSeedUsers(baseCreated: string, totalCount = 40): UserRecord[] {
  const users = buildAnchorUsers(baseCreated)

  for (let i = users.length + 1; i <= totalCount; i += 1) {
    const createdDaysAgo = faker.number.int({ min: 5, max: 180 })
    const updatedDaysAgo = faker.number.int({ min: 0, max: Math.min(createdDaysAgo, 30) })
    const rawHandle = faker.internet
      .username()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    const handle = rawHandle.slice(0, 12) || 'member'
    const hasLoggedIn = faker.datatype.boolean({ probability: 0.9 })
    const lastLoginDays = faker.number.int({ min: 0, max: Math.min(createdDaysAgo, 45) })

    users.push({
      id: `usr_${String(i).padStart(2, '0')}`,
      name: faker.person.fullName(),
      email: `${handle}.${i}@example.com`,
      password: 'User123!',
      role: faker.helpers.weightedArrayElement([
        { weight: 15, value: 'admin' as const },
        { weight: 85, value: 'viewer' as const },
      ]),
      status: faker.helpers.weightedArrayElement([
        { weight: 88, value: 'active' as const },
        { weight: 12, value: 'banned' as const },
      ]),
      emailVerified: faker.datatype.boolean({ probability: 0.82 }),
      lastLoginAt: hasLoggedIn
        ? isoDaysAgo(
            lastLoginDays,
            faker.number.int({ min: 0, max: 23 }),
            faker.number.int({ min: 0, max: 59 }),
          )
        : null,
      createdAt: isoDaysAgo(createdDaysAgo),
      updatedAt: isoDaysAgo(updatedDaysAgo),
    })
  }

  return users
}

function createSeedCategories(baseCreated: string): CategoryRecord[] {
  const anchors: CategoryRecord[] = [
    {
      id: 'cat_01',
      name: '数码外设',
      slug: 'digital-peripherals',
      parentId: null,
      description: '键盘、鼠标、显示器支架等桌面生产力外设',
      sortOrder: 1,
      isActive: true,
      createdAt: baseCreated,
      updatedAt: baseCreated,
    },
    {
      id: 'cat_02',
      name: '机械键盘',
      slug: 'mechanical-keyboards',
      parentId: 'cat_01',
      description: '客制化与量产机械键盘套件',
      sortOrder: 2,
      isActive: true,
      createdAt: isoDaysAgo(90),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: 'cat_03',
      name: '音频设备',
      slug: 'audio-gear',
      parentId: null,
      description: '降噪耳机、桌面音箱与声卡',
      sortOrder: 3,
      isActive: true,
      createdAt: isoDaysAgo(88),
      updatedAt: isoDaysAgo(8),
    },
    {
      id: 'cat_04',
      name: '智能家居',
      slug: 'smart-home',
      parentId: null,
      description: '环境传感器、智能照明与网关',
      sortOrder: 4,
      isActive: true,
      createdAt: isoDaysAgo(75),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: 'cat_05',
      name: '软件订阅',
      slug: 'software-licenses',
      parentId: null,
      description: '效率工具与云服务年度授权',
      sortOrder: 5,
      isActive: true,
      createdAt: isoDaysAgo(65),
      updatedAt: isoDaysAgo(4),
    },
    {
      id: 'cat_06',
      name: '清仓配件',
      slug: 'clearance-accessories',
      parentId: 'cat_01',
      description: '停产线材与旧款保护壳',
      sortOrder: 9,
      isActive: false,
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(20),
    },
  ]

  const extraSpecs: Array<{
    name: string
    slug: string
    parentId: string | null
    description: string
    sortOrder: number
    isActive: boolean
  }> = [
    {
      name: '无线鼠标',
      slug: 'wireless-mice',
      parentId: 'cat_01',
      description: '轻量化游戏与多设备办公无线鼠标',
      sortOrder: 10,
      isActive: true,
    },
    {
      name: '显示器与支架',
      slug: 'monitors-stands',
      parentId: null,
      description: '4K/5K 创作显示器及气弹簧桌面支架',
      sortOrder: 6,
      isActive: true,
    },
    {
      name: '扩展坞与电源',
      slug: 'docks-power',
      parentId: null,
      description: '雷电扩展坞、氮化镓快充与编织数据线',
      sortOrder: 7,
      isActive: true,
    },
    {
      name: '人体工学桌椅',
      slug: 'ergonomic-furniture',
      parentId: null,
      description: '电动升降桌、工学椅与护腕掌托',
      sortOrder: 8,
      isActive: true,
    },
    {
      name: '轴体与键帽',
      slug: 'switches-keycaps',
      parentId: 'cat_02',
      description: 'PBT 热升华键帽与客制化线性/段落轴体',
      sortOrder: 11,
      isActive: true,
    },
    {
      name: '头戴降噪耳机',
      slug: 'anc-headphones',
      parentId: 'cat_03',
      description: '混合主动降噪无线耳机与录音监听耳麦',
      sortOrder: 12,
      isActive: true,
    },
    {
      name: '桌面监听音箱',
      slug: 'desktop-monitors',
      parentId: 'cat_03',
      description: '近场有源监听音箱与桌面解码耳放',
      sortOrder: 13,
      isActive: true,
    },
    {
      name: '桌面照明灯具',
      slug: 'desk-lighting',
      parentId: 'cat_04',
      description: '屏幕挂灯、RGB 氛围灯条与色温传感器',
      sortOrder: 14,
      isActive: true,
    },
    {
      name: '云同步与插件',
      slug: 'cloud-plugins',
      parentId: 'cat_05',
      description: '团队协作插件、设计资源库与备份空间',
      sortOrder: 15,
      isActive: true,
    },
    {
      name: '旧款展示样品',
      slug: 'legacy-samples',
      parentId: 'cat_07',
      description: '线下门店展示退役样品（停售归档）',
      sortOrder: 99,
      isActive: false,
    },
  ]

  const extra = extraSpecs.map((spec, idx) => {
    const createdDaysAgo = faker.number.int({ min: 25, max: 160 })
    const updatedDaysAgo = faker.number.int({ min: 0, max: Math.min(createdDaysAgo, 25) })
    return {
      id: `cat_${String(anchors.length + idx + 1).padStart(2, '0')}`,
      name: spec.name,
      slug: spec.slug,
      parentId: spec.parentId,
      description: spec.description,
      sortOrder: spec.sortOrder,
      isActive: spec.isActive,
      createdAt: isoDaysAgo(createdDaysAgo),
      updatedAt: isoDaysAgo(updatedDaysAgo),
    }
  })

  return [...anchors, ...extra]
}

const PRODUCT_CATALOG_TEMPLATES: Record<
  string,
  { prefix: string; series: string[]; nouns: string[]; specs: string[] }
> = {
  cat_01: {
    prefix: 'DP',
    series: ['Aura', 'Pulse', 'Apex', 'Nova', 'Vertex', 'Kinetix'],
    nouns: ['桌面手托', '精密鼠标垫', '铝制散热底座', '桌面理线盒', '数位手写板'],
    specs: ['CNC 阳极氧化铝合金工艺，细腻磨砂质感。', '磁吸模块化设计，适配极简桌面布局。'],
  },
  cat_02: {
    prefix: 'KB',
    series: ['Aura', 'KeyForge', 'Tactile', 'Gasket', 'Matrix', 'Orbit'],
    nouns: ['三模机械键盘', '矮轴便携键盘', '铝坨坨客制化套件', '75% 配列键盘', '数字小键盘'],
    specs: [
      'Gasket 硅胶垫片结构，支持 QMK/VIA 改键与全键热插拔。',
      'PBT 双色注塑键帽，低延迟三模连接。',
    ],
  },
  cat_03: {
    prefix: 'AU',
    series: ['Silence', 'Studio', 'Echo', 'Sonic', 'Acousti', 'Vibe'],
    nouns: ['主动降噪耳机', '有源监听音箱', 'USB 电容麦克风', '桌面解码耳放', '真无线耳塞'],
    specs: [
      '支持 LDAC 高清音频编解码，提供沉浸式声场体验。',
      '内置 DSP 声学调校，低失真高解析输出。',
    ],
  },
  cat_04: {
    prefix: 'SH',
    series: ['Lumina', 'Matter', 'Sense', 'Breeze', 'Halo', 'SmartNode'],
    nouns: ['屏幕挂灯', '多模智能网关', '温湿度传感器', '人体存在感应器', 'RGB 拾音灯带'],
    specs: [
      '支持 Matter 与 Thread 协议，毫秒级本地自动化联动。',
      'Ra97 高显色指数防眩光光学设计。',
    ],
  },
  cat_05: {
    prefix: 'SW',
    series: ['DevFlow', 'CloudSync', 'NoteCraft', 'FocusPro', 'DesignKit'],
    nouns: ['专业版年卡', '团队协作席位', 'AI 效率插件授权', '云端加密备份包'],
    specs: ['电子激活码即时下发，支持多端实时同步与 SSO 登录。', '含全年功能更新与优先技术支持。'],
  },
  cat_07: {
    prefix: 'MS',
    series: ['Viper', 'AirLite', 'TrackPro', 'Glider', 'Stealth'],
    nouns: ['镁合金无线鼠标', '人体工学垂直鼠标', '双模轨迹球', '8K 竞技鼠标'],
    specs: ['PAW3950 旗舰光学传感器，49g 超轻量化设计。', '光学微动开关搭配超长续航低功耗芯片。'],
  },
  cat_08: {
    prefix: 'MN',
    series: ['Vision', 'ProView', 'ClearDisplay', 'FlexArm'],
    nouns: ['4K 设计显示器', '便携副屏', '气弹簧显示器支架', '双屏联动悬臂'],
    specs: [
      '98% DCI-P3 广色域出厂校色，支持 90W Type-C 一线直连。',
      '高承重铝合金悬臂，多角度顺滑悬停。',
    ],
  },
  cat_09: {
    prefix: 'DK',
    series: ['DockX', 'VoltMax', 'GaNPro', 'ThunderLink'],
    nouns: ['雷电扩展坞', '140W 氮化镓充电器', '磁吸无线充底座', '240W 编织快充线'],
    specs: ['支持多口独立快充与 40Gbps 高速数据传输。', '智能温控防护芯片，兼容主流笔记本与平板。'],
  },
  cat_10: {
    prefix: 'EG',
    series: ['ErgoLift', 'Posture', 'CloudSit', 'Balance'],
    nouns: ['双电机升降桌', '网布人体工学椅', '记忆棉腰靠', '铝制脚踏板'],
    specs: ['静音双电机平稳升降，支持 4 档高度记忆。', '高弹透气网布与自适应腰部支撑设计。'],
  },
}

function buildAnchorProducts(): ProductRecord[] {
  return [
    {
      id: 'prd_01',
      sku: 'KB-AL75-BLK',
      name: 'Aura 75 铝坨坨三模机械键盘',
      categoryId: 'cat_02',
      priceCents: 89900,
      stock: 46,
      status: 'active',
      description: 'CNC 阳极氧化铝合金机身，Gasket 结构，支持 QMK/VIA。',
      createdAt: isoDaysAgo(85),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'prd_02',
      sku: 'KB-SPLIT-WHT',
      name: 'ErgoSplit 人体工学分体键盘',
      categoryId: 'cat_02',
      priceCents: 129900,
      stock: 18,
      status: 'active',
      description: '双模低延迟分体配列，标配掌托与热插拔轴座。',
      createdAt: isoDaysAgo(78),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: 'prd_03',
      sku: 'MS-PRO-MAG',
      name: 'Pulse Pro 镁合金无线鼠标',
      categoryId: 'cat_01',
      priceCents: 49900,
      stock: 82,
      status: 'active',
      description: '49g 轻量化机身，PAW3950 传感器，8K 回报率接收器。',
      createdAt: isoDaysAgo(70),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: 'prd_04',
      sku: 'AU-ANC-S1',
      name: 'Silence One 混合主动降噪耳机',
      categoryId: 'cat_03',
      priceCents: 159900,
      stock: 27,
      status: 'active',
      description: '-48dB 深度降噪，LDAC 高清编码，45 小时续航。',
      createdAt: isoDaysAgo(64),
      updatedAt: isoDaysAgo(4),
    },
    {
      id: 'prd_05',
      sku: 'AU-MON-M4',
      name: 'Studio M4 有源监听音箱',
      categoryId: 'cat_03',
      priceCents: 119900,
      stock: 14,
      status: 'active',
      description: '4 英寸编织盆低音单元，支持 TRS 平衡输入与 USB-C。',
      createdAt: isoDaysAgo(55),
      updatedAt: isoDaysAgo(7),
    },
    {
      id: 'prd_06',
      sku: 'SH-BAR-PRO',
      name: 'Lumina 屏幕挂灯 Pro',
      categoryId: 'cat_04',
      priceCents: 34900,
      stock: 112,
      status: 'active',
      description: 'Ra97 高显指非对称光路，配无线旋钮调光器。',
      createdAt: isoDaysAgo(50),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'prd_07',
      sku: 'SH-HUB-M1',
      name: 'Matter 多模智能中枢网关',
      categoryId: 'cat_04',
      priceCents: 26900,
      stock: 64,
      status: 'active',
      description: '同时桥接 Thread、Zigbee 与蓝牙 Mesh 设备。',
      createdAt: isoDaysAgo(44),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: 'prd_08',
      sku: 'SW-PRO-1Y',
      name: 'DevFlow 工作台专业版年卡',
      categoryId: 'cat_05',
      priceCents: 39800,
      stock: 999,
      status: 'active',
      description: '云同步与团队协作空间一年期订阅激活码。',
      createdAt: isoDaysAgo(40),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: 'prd_09',
      sku: 'DK-TB4-12',
      name: 'DockX 雷电 4 扩展坞（工程样机）',
      categoryId: 'cat_01',
      priceCents: 149900,
      stock: 5,
      status: 'draft',
      description: '96W 反向供电，双 4K60Hz 显示输出，2.5G 网口。',
      createdAt: isoDaysAgo(12),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: 'prd_10',
      sku: 'AC-CABLE-OLD',
      name: '初代螺旋航插数据线',
      categoryId: 'cat_06',
      priceCents: 9900,
      stock: 0,
      status: 'archived',
      description: '已迭代下架的旧版 USB-A 转 Type-C 编织线。',
      createdAt: isoDaysAgo(92),
      updatedAt: isoDaysAgo(30),
    },
  ]
}

function createSeedProducts(
  categories: readonly CategoryRecord[],
  totalCount = 100,
): ProductRecord[] {
  const products = buildAnchorProducts()
  const activeCategories = categories.filter((c) => c.isActive)
  const editionTags = ['Pro', 'Air', 'Max', 'Lite', 'SE', 'Studio', '2026 款']
  const colorVariants = ['曜石黑', '星耀银', '月岩灰', '深海蓝', '奶油白', '松石绿']

  for (let i = products.length + 1; i <= totalCount; i += 1) {
    const category = faker.helpers.arrayElement(activeCategories)
    const fallbackTpl = PRODUCT_CATALOG_TEMPLATES.cat_01!
    const tpl = PRODUCT_CATALOG_TEMPLATES[category.id] ?? fallbackTpl

    const series = faker.helpers.arrayElement(tpl.series)
    const noun = faker.helpers.arrayElement(tpl.nouns)
    const tag = faker.helpers.arrayElement(editionTags)
    const color = faker.helpers.arrayElement(colorVariants)
    const status = faker.helpers.weightedArrayElement([
      { weight: 78, value: 'active' as const },
      { weight: 12, value: 'draft' as const },
      { weight: 10, value: 'archived' as const },
    ])
    const createdDaysAgo = faker.number.int({ min: 3, max: 175 })
    const updatedDaysAgo = faker.number.int({ min: 0, max: Math.min(createdDaysAgo, 20) })
    const codeSuffix = faker.string.alphanumeric({ length: 3, casing: 'upper' })

    products.push({
      id: `prd_${String(i).padStart(3, '0')}`,
      sku: `${tpl.prefix}-${codeSuffix}-${String(i).padStart(3, '0')}`,
      name: `${series} ${noun} ${tag} (${color})`,
      categoryId: category.id,
      priceCents:
        faker.number.int({ min: 8, max: 249 }) * 1000 -
        (faker.datatype.boolean({ probability: 0.65 }) ? 100 : 0),
      stock: status === 'archived' ? 0 : faker.number.int({ min: 0, max: 280 }),
      status,
      description: `${faker.helpers.arrayElement(tpl.specs)} 配色：${color}。`,
      createdAt: isoDaysAgo(createdDaysAgo),
      updatedAt: isoDaysAgo(updatedDaysAgo),
    })
  }

  return products
}

interface OrderSeedTemplate {
  id: string
  orderNo: string
  userId: string
  status: OrderRecord['status']
  daysAgo: number
  hourOffset: number
  address: string
  notes: string | null
  lines: Array<{ product: ProductRecord; quantity: number }>
}

function buildAnchorOrders(products: readonly ProductRecord[]): OrderSeedTemplate[] {
  return [
    {
      id: '900100200300400501',
      orderNo: 'ORD-20261125-001',
      userId: 'usr_03',
      status: 'pending',
      daysAgo: 0,
      hourOffset: 10,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: '工作日白天配送',
      lines: [
        { product: products[0]!, quantity: 1 },
        { product: products[5]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400502',
      orderNo: 'ORD-20261124-002',
      userId: 'usr_04',
      status: 'paid',
      daysAgo: 1,
      hourOffset: 11,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: products[3]!, quantity: 1 },
        { product: products[2]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400503',
      orderNo: 'ORD-20261122-003',
      userId: 'usr_02',
      status: 'shipped',
      daysAgo: 3,
      hourOffset: 14,
      address: '杭州市余杭区文一西路 969 号',
      notes: '需开具电子普票',
      lines: [{ product: products[1]!, quantity: 1 }],
    },
    {
      id: '900100200300400504',
      orderNo: 'ORD-20261120-004',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 5,
      hourOffset: 16,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [
        { product: products[4]!, quantity: 1 },
        { product: products[7]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400505',
      orderNo: 'ORD-20261118-005',
      userId: 'usr_05',
      status: 'completed',
      daysAgo: 7,
      hourOffset: 9,
      address: '深圳市南山区科技园科苑路 15 号',
      notes: null,
      lines: [
        { product: products[0]!, quantity: 2 },
        { product: products[2]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400506',
      orderNo: 'ORD-20261114-006',
      userId: 'usr_04',
      status: 'completed',
      daysAgo: 11,
      hourOffset: 15,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: products[6]!, quantity: 2 },
        { product: products[5]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400507',
      orderNo: 'ORD-20261110-007',
      userId: 'usr_06',
      status: 'cancelled',
      daysAgo: 15,
      hourOffset: 12,
      address: '广州市天河区珠江新城高德置地冬广场',
      notes: '用户主动取消订单',
      lines: [{ product: products[3]!, quantity: 1 }],
    },
    {
      id: '900100200300400508',
      orderNo: 'ORD-20261105-008',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 20,
      hourOffset: 18,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [
        { product: products[1]!, quantity: 1 },
        { product: products[7]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400509',
      orderNo: 'ORD-20261028-009',
      userId: 'usr_05',
      status: 'completed',
      daysAgo: 28,
      hourOffset: 10,
      address: '深圳市南山区科技园科苑路 15 号',
      notes: '企业采购批量发货',
      lines: [
        { product: products[2]!, quantity: 4 },
        { product: products[5]!, quantity: 4 },
      ],
    },
    {
      id: '900100200300400510',
      orderNo: 'ORD-20261015-010',
      userId: 'usr_02',
      status: 'completed',
      daysAgo: 41,
      hourOffset: 13,
      address: '杭州市余杭区文一西路 969 号',
      notes: null,
      lines: [
        { product: products[3]!, quantity: 2 },
        { product: products[4]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400511',
      orderNo: 'ORD-20260925-011',
      userId: 'usr_04',
      status: 'completed',
      daysAgo: 61,
      hourOffset: 17,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: products[0]!, quantity: 3 },
        { product: products[7]!, quantity: 3 },
      ],
    },
    {
      id: '900100200300400512',
      orderNo: 'ORD-20260908-012',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 78,
      hourOffset: 11,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [{ product: products[1]!, quantity: 2 }],
    },
  ]
}

function pickOrderStatus(daysAgo: number): OrderRecord['status'] {
  if (daysAgo <= 2) {
    return faker.helpers.weightedArrayElement([
      { weight: 35, value: 'pending' as const },
      { weight: 40, value: 'paid' as const },
      { weight: 20, value: 'shipped' as const },
      { weight: 5, value: 'cancelled' as const },
    ])
  }
  if (daysAgo <= 10) {
    return faker.helpers.weightedArrayElement([
      { weight: 10, value: 'pending' as const },
      { weight: 20, value: 'paid' as const },
      { weight: 35, value: 'shipped' as const },
      { weight: 27, value: 'completed' as const },
      { weight: 8, value: 'cancelled' as const },
    ])
  }
  return faker.helpers.weightedArrayElement([
    { weight: 90, value: 'completed' as const },
    { weight: 10, value: 'cancelled' as const },
  ])
}

function createSeedOrders(
  users: readonly UserRecord[],
  products: readonly ProductRecord[],
  totalCount = 200,
): { orders: OrderRecord[]; orderItems: OrderItemRecord[] } {
  const templates = buildAnchorOrders(products)
  const orderableProducts = products.filter((p) => p.status === 'active')
  const notePool = [
    '工作日白天配送，放置前台代收即可',
    '请开具电子增值税普通发票',
    '企业采购，顺丰标快直发',
    '周末配送请提前致电确认',
    '礼盒加固包装，勿折角',
  ]

  for (let seq = templates.length + 1; seq <= totalCount; seq += 1) {
    // Spread across 0..179d so 7d/30d/90d charts and previous comparison windows all stay populated
    const daysAgo =
      seq <= 80
        ? faker.number.int({ min: 0, max: 29 })
        : seq <= 145
          ? faker.number.int({ min: 30, max: 89 })
          : faker.number.int({ min: 90, max: 179 })

    const hourOffset = faker.number.int({ min: 0, max: 23 })
    const dateStamp = isoDaysAgo(daysAgo, hourOffset).slice(0, 10).replace(/-/g, '')
    const pickedProducts = faker.helpers.arrayElements(orderableProducts, { min: 1, max: 3 })
    const user = faker.helpers.arrayElement(users)

    templates.push({
      id: `900100200300400${String(500 + seq).padStart(3, '0')}`,
      orderNo: `ORD-${dateStamp}-${String(seq).padStart(3, '0')}`,
      userId: user.id,
      status: pickOrderStatus(daysAgo),
      daysAgo,
      hourOffset,
      address: `${faker.location.state()}${faker.location.city()}${faker.location.streetAddress()}`,
      notes: faker.datatype.boolean({ probability: 0.28 })
        ? faker.helpers.arrayElement(notePool)
        : null,
      lines: pickedProducts.map((product) => ({
        product,
        quantity: faker.number.int({ min: 1, max: 3 }),
      })),
    })
  }

  const orders: OrderRecord[] = []
  const orderItems: OrderItemRecord[] = []

  for (const tpl of templates) {
    const timestamp = isoDaysAgo(tpl.daysAgo, tpl.hourOffset)
    let totalCents = 0
    let itemCount = 0

    for (const [idx, line] of tpl.lines.entries()) {
      const subtotalCents = line.product.priceCents * line.quantity
      totalCents += subtotalCents
      itemCount += line.quantity
      orderItems.push({
        id: `oi_${tpl.id.slice(-3)}_${idx + 1}`,
        orderId: tpl.id,
        productId: line.product.id,
        productName: line.product.name,
        sku: line.product.sku,
        unitPriceCents: line.product.priceCents,
        quantity: line.quantity,
        subtotalCents,
      })
    }

    orders.push({
      id: tpl.id,
      orderNo: tpl.orderNo,
      userId: tpl.userId,
      status: tpl.status,
      totalCents,
      itemCount,
      shippingAddress: tpl.address,
      notes: tpl.notes,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  }

  return { orders, orderItems }
}

export function buildSeedDataset(): SeedDataset {
  faker.seed(FAKER_SEED)
  const baseCreated = isoDaysAgo(180)
  const users = createSeedUsers(baseCreated)
  const categories = createSeedCategories(baseCreated)
  const products = createSeedProducts(categories)
  const { orders, orderItems } = createSeedOrders(users, products)

  return {
    users,
    categories,
    products,
    orders,
    orderItems,
  }
}
