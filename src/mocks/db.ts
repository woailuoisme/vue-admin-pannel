import { Collection } from '@msw/data'
import { persist } from '@msw/data/extensions/persist'
import { z } from 'zod'
import { resetShowcaseDb } from './showcase/db'

const mockResetHooks = new Set<() => void>()

export function onMockDatabaseReset(hook: () => void): void {
  mockResetHooks.add(hook)
}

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
export type OrderItemRecord = z.infer<typeof orderItemRecordSchema>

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

const SEED_VERSION_KEY = 'vue-admin:mock-seed-version'
export const MOCK_SEED_VERSION = 'v2-faker-20261125'

let seedPromise: Promise<void> | null = null

function clearPersistedStorage(): void {
  if (typeof localStorage === 'undefined') {
    return
  }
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

function clearCollections(): void {
  orderItemsCollection.clear()
  ordersCollection.clear()
  productsCollection.clear()
  categoriesCollection.clear()
  usersCollection.clear()
}

async function seedInitialData(): Promise<void> {
  const { buildSeedDataset } = await import('./seed')
  const { users, categories, products, orders, orderItems } = buildSeedDataset()

  await Promise.all([
    usersCollection.createMany(users.length, (i) => users[i]!),
    categoriesCollection.createMany(categories.length, (i) => categories[i]!),
    productsCollection.createMany(products.length, (i) => products[i]!),
    ordersCollection.createMany(orders.length, (i) => orders[i]!),
    orderItemsCollection.createMany(orderItems.length, (i) => orderItems[i]!),
  ])

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SEED_VERSION_KEY, MOCK_SEED_VERSION)
  }
}

export async function ensureSeeded(): Promise<void> {
  const versionMismatch =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEED_VERSION_KEY) !== MOCK_SEED_VERSION

  if (usersCollection.count() > 0 && !versionMismatch) {
    return
  }

  if (!seedPromise) {
    seedPromise = (async () => {
      if (versionMismatch) {
        clearPersistedStorage()
        clearCollections()
      }
      await seedInitialData()
    })().finally(() => {
      seedPromise = null
    })
  }
  await seedPromise
}

export async function resetMockDatabase(): Promise<void> {
  clearPersistedStorage()
  clearCollections()
  resetShowcaseDb()
  for (const hook of mockResetHooks) {
    hook()
  }
  await seedInitialData()
}
