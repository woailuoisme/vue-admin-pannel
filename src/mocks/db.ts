import { Collection } from '@msw/data'
import { persist } from '@msw/data/extensions/persist'
import { z } from 'zod'

export const userRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  password: z.string(),
  role: z.enum(['admin', 'viewer']),
  status: z.enum(['active', 'banned']),
  emailVerified: z.boolean(),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const categoryRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  parentId: z.string().nullable(),
  description: z.string().nullable(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const productRecordSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  categoryId: z.string(),
  priceCents: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const orderRecordSchema = z.object({
  id: z.string(),
  orderNo: z.string(),
  userId: z.string(),
  status: z.enum(['pending', 'paid', 'shipped', 'completed', 'cancelled']),
  totalCents: z.number().int().nonnegative(),
  itemCount: z.number().int().positive(),
  shippingAddress: z.string(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const orderItemRecordSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  productId: z.string(),
  productName: z.string(),
  sku: z.string(),
  unitPriceCents: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  subtotalCents: z.number().int().nonnegative(),
})

export type UserRecord = z.infer<typeof userRecordSchema>
export type CategoryRecord = z.infer<typeof categoryRecordSchema>
export type ProductRecord = z.infer<typeof productRecordSchema>
export type OrderRecord = z.infer<typeof orderRecordSchema>

export const usersCollection = new Collection({
  schema: userRecordSchema,
  extensions: [persist()],
})

export const categoriesCollection = new Collection({
  schema: categoryRecordSchema,
  extensions: [persist()],
})

export const productsCollection = new Collection({
  schema: productRecordSchema,
  extensions: [persist()],
})

export const ordersCollection = new Collection({
  schema: orderRecordSchema,
  extensions: [persist()],
})

export const orderItemsCollection = new Collection({
  schema: orderItemRecordSchema,
  extensions: [persist()],
})

function isoDaysAgo(daysAgo: number, hourOffset = 10): string {
  const date = new Date(Date.now() - daysAgo * 86_400_000)
  date.setUTCHours(hourOffset, 15, 0, 0)
  return date.toISOString()
}

let seedPromise: Promise<void> | null = null

async function seedInitialData(): Promise<void> {
  const baseCreated = isoDaysAgo(95)

  const seedUsers: UserRecord[] = [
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

  const seedCategories: CategoryRecord[] = [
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

  const seedProducts: ProductRecord[] = [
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

  const orderTemplates: Array<{
    id: string
    orderNo: string
    userId: string
    status: OrderRecord['status']
    daysAgo: number
    address: string
    notes: string | null
    lines: Array<{ product: ProductRecord; quantity: number }>
  }> = [
    {
      id: '900100200300400501',
      orderNo: 'ORD-20261125-001',
      userId: 'usr_03',
      status: 'pending',
      daysAgo: 0,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: '工作日白天配送',
      lines: [
        { product: seedProducts[0]!, quantity: 1 },
        { product: seedProducts[5]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400502',
      orderNo: 'ORD-20261124-002',
      userId: 'usr_04',
      status: 'paid',
      daysAgo: 1,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: seedProducts[3]!, quantity: 1 },
        { product: seedProducts[2]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400503',
      orderNo: 'ORD-20261122-003',
      userId: 'usr_02',
      status: 'shipped',
      daysAgo: 3,
      address: '杭州市余杭区文一西路 969 号',
      notes: '需开具电子普票',
      lines: [{ product: seedProducts[1]!, quantity: 1 }],
    },
    {
      id: '900100200300400504',
      orderNo: 'ORD-20261120-004',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 5,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [
        { product: seedProducts[4]!, quantity: 1 },
        { product: seedProducts[7]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400505',
      orderNo: 'ORD-20261118-005',
      userId: 'usr_05',
      status: 'completed',
      daysAgo: 7,
      address: '深圳市南山区科技园科苑路 15 号',
      notes: null,
      lines: [
        { product: seedProducts[0]!, quantity: 2 },
        { product: seedProducts[2]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400506',
      orderNo: 'ORD-20261114-006',
      userId: 'usr_04',
      status: 'completed',
      daysAgo: 11,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: seedProducts[6]!, quantity: 2 },
        { product: seedProducts[5]!, quantity: 2 },
      ],
    },
    {
      id: '900100200300400507',
      orderNo: 'ORD-20261110-007',
      userId: 'usr_06',
      status: 'cancelled',
      daysAgo: 15,
      address: '广州市天河区珠江新城高德置地冬广场',
      notes: '用户主动取消订单',
      lines: [{ product: seedProducts[3]!, quantity: 1 }],
    },
    {
      id: '900100200300400508',
      orderNo: 'ORD-20261105-008',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 20,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [
        { product: seedProducts[1]!, quantity: 1 },
        { product: seedProducts[7]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400509',
      orderNo: 'ORD-20261028-009',
      userId: 'usr_05',
      status: 'completed',
      daysAgo: 28,
      address: '深圳市南山区科技园科苑路 15 号',
      notes: '企业采购批量发货',
      lines: [
        { product: seedProducts[2]!, quantity: 4 },
        { product: seedProducts[5]!, quantity: 4 },
      ],
    },
    {
      id: '900100200300400510',
      orderNo: 'ORD-20261015-010',
      userId: 'usr_02',
      status: 'completed',
      daysAgo: 41,
      address: '杭州市余杭区文一西路 969 号',
      notes: null,
      lines: [
        { product: seedProducts[3]!, quantity: 2 },
        { product: seedProducts[4]!, quantity: 1 },
      ],
    },
    {
      id: '900100200300400511',
      orderNo: 'ORD-20260925-011',
      userId: 'usr_04',
      status: 'completed',
      daysAgo: 61,
      address: '北京市海淀区中关村软件园 19 号楼',
      notes: null,
      lines: [
        { product: seedProducts[0]!, quantity: 3 },
        { product: seedProducts[7]!, quantity: 3 },
      ],
    },
    {
      id: '900100200300400512',
      orderNo: 'ORD-20260908-012',
      userId: 'usr_03',
      status: 'completed',
      daysAgo: 78,
      address: '上海市浦东新区张江科学城 88 号 B 座 1204',
      notes: null,
      lines: [{ product: seedProducts[1]!, quantity: 2 }],
    },
  ]

  await Promise.all([
    ...seedUsers.map((u) => usersCollection.create(u)),
    ...seedCategories.map((c) => categoriesCollection.create(c)),
    ...seedProducts.map((p) => productsCollection.create(p)),
  ])

  const orderCreatePromises: Promise<unknown>[] = []
  const itemCreatePromises: Promise<unknown>[] = []

  for (const tpl of orderTemplates) {
    const timestamp = isoDaysAgo(tpl.daysAgo)
    let totalCents = 0
    let itemCount = 0

    for (const [idx, line] of tpl.lines.entries()) {
      const subtotalCents = line.product.priceCents * line.quantity
      totalCents += subtotalCents
      itemCount += line.quantity
      itemCreatePromises.push(
        orderItemsCollection.create({
          id: `oi_${tpl.id.slice(-3)}_${idx + 1}`,
          orderId: tpl.id,
          productId: line.product.id,
          productName: line.product.name,
          sku: line.product.sku,
          unitPriceCents: line.product.priceCents,
          quantity: line.quantity,
          subtotalCents,
        }),
      )
    }

    orderCreatePromises.push(
      ordersCollection.create({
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
      }),
    )
  }

  await Promise.all([...orderCreatePromises, ...itemCreatePromises])
}

export async function ensureSeeded(): Promise<void> {
  if (usersCollection.count() > 0) {
    return
  }
  if (!seedPromise) {
    seedPromise = seedInitialData().finally(() => {
      seedPromise = null
    })
  }
  await seedPromise
}

export async function resetMockDatabase(): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith('msw/data/storage')) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key)
    }
  }

  orderItemsCollection.clear()
  ordersCollection.clear()
  productsCollection.clear()
  categoriesCollection.clear()
  usersCollection.clear()

  await seedInitialData()
}
