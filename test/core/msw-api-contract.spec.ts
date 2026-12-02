import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { buildSeedDataset } from '@/mocks/seed'

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  resetAuthAndIdempotencyState()
  await resetMockDatabase()
})
afterAll(() => server.close())

async function signInAs(email: string, password: string): Promise<string> {
  const res = await fetch('/v1/auth/sign-in/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = (await res.json()) as { accessToken: string }
  return data.accessToken
}

describe('MSW + @msw/data api.md v1 contract', () => {
  it('returns { items, meta } envelope and rejects undeclared filter/sort with 400', async () => {
    const token = await signInAs('admin@example.com', 'Admin123!')

    const listRes = await fetch('/v1/categories?filter[isActive]=true&sort=sortOrder&page=1&pageSize=2', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(listRes.status).toBe(200)
    expect(listRes.headers.get('x-request-id')).toBeTruthy()
    const payload = (await listRes.json()) as {
      items: Array<{ isActive: boolean }>
      meta: { page: number; pageSize: number; total: number; totalPages: number }
    }
    expect(payload.items).toHaveLength(2)
    expect(payload.items.every((c) => c.isActive)).toBe(true)
    expect(payload.meta.total).toBeGreaterThanOrEqual(5)

    const badFilterRes = await fetch('/v1/categories?filter[unknownField]=1', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(badFilterRes.status).toBe(400)
    const badBody = (await badFilterRes.json()) as { code: string }
    expect(badBody.code).toBe('BAD_REQUEST')
  })

  it('supports Idempotency-Key replay, 409 conflict, three-state PATCH, and 204 DELETE', async () => {
    const token = await signInAs('admin@example.com', 'Admin123!')
    const idemKey = crypto.randomUUID()

    const createInit: RequestInit = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({
        name: '无线充底座',
        slug: 'wireless-chargers',
        parentId: null,
        description: 'Qi2 磁吸桌面充',
        sortOrder: 10,
        isActive: true,
      }),
    }

    const first = await fetch('/v1/categories', createInit)
    expect(first.status).toBe(201)
    const created = (await first.json()) as { id: string; description: string | null }

    const replay = await fetch('/v1/categories', createInit)
    expect(replay.status).toBe(201)
    const replayed = (await replay.json()) as { id: string }
    expect(replayed.id).toBe(created.id)

    const conflict = await fetch('/v1/categories', {
      ...createInit,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
    })
    expect(conflict.status).toBe(409)

    // PATCH omit keeps description; explicit null clears it
    const patchNameOnly = await fetch(`/v1/categories/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: '桌面磁吸充' }),
    })
    const patched1 = (await patchNameOnly.json()) as { name: string; description: string | null }
    expect(patched1.name).toBe('桌面磁吸充')
    expect(patched1.description).toBe('Qi2 磁吸桌面充')

    const patchClearDesc = await fetch(`/v1/categories/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ description: null }),
    })
    const patched2 = (await patchClearDesc.json()) as { description: string | null }
    expect(patched2.description).toBeNull()

    const del = await fetch(`/v1/categories/${created.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(del.status).toBe(204)
  })

  it('blocks viewer write operations with 403 and enforces order state transitions', async () => {
    const viewerToken = await signInAs('viewer@example.com', 'Viewer123!')
    const forbiddenRes = await fetch('/v1/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`,
      },
      body: JSON.stringify({
        sku: 'TEST-01',
        name: 'Test',
        categoryId: 'cat_01',
        priceCents: 100,
        stock: 1,
      }),
    })
    expect(forbiddenRes.status).toBe(403)

    const adminToken = await signInAs('admin@example.com', 'Admin123!')
    const badTransition = await fetch('/v1/orders/900100200300400504', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'pending' }),
    })
    expect(badTransition.status).toBe(409)

    const overviewRes = await fetch('/v1/overview?range=30d', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    expect(overviewRes.status).toBe(200)
    const overview = (await overviewRes.json()) as {
      kpis: { orderCount: number }
      trend: unknown[]
    }
    expect(overview.kpis.orderCount).toBeGreaterThan(0)
    expect(overview.trend.length).toBeGreaterThan(0)
  })

  it('handles pageSize=0 fallback, <> operator, include allowlist, and concurrent Idempotency-Key', async () => {
    const token = await signInAs('admin@example.com', 'Admin123!')

    const zeroPagination = await fetch('/v1/categories?page=0&pageSize=0', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(zeroPagination.status).toBe(200)
    const zeroBody = (await zeroPagination.json()) as {
      meta: { page: number; pageSize: number }
    }
    expect(zeroBody.meta.page).toBe(1)
    expect(zeroBody.meta.pageSize).toBe(20)

    const notEqualRes = await fetch('/v1/orders?filter[status]=<>cancelled&pageSize=100', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(notEqualRes.status).toBe(200)
    const notEqualBody = (await notEqualRes.json()) as {
      items: Array<{ status: string }>
    }
    expect(notEqualBody.items.every((item) => item.status !== 'cancelled')).toBe(true)

    const badInclude = await fetch('/v1/products?include=unknownRel', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(badInclude.status).toBe(400)

    const sharedKey = crypto.randomUUID()
    const payload = {
      name: '并发幂等分类',
      slug: `concurrent-cat-${sharedKey.slice(0, 6)}`,
      parentId: null,
      description: null,
      sortOrder: 99,
      isActive: true,
    }
    const [resA, resB] = await Promise.all([
      fetch('/v1/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': sharedKey,
        },
        body: JSON.stringify(payload),
      }),
      fetch('/v1/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Idempotency-Key': sharedKey,
        },
        body: JSON.stringify(payload),
      }),
    ])
    expect(resA.status).toBe(201)
    expect(resB.status).toBe(201)
    const bodyA = (await resA.json()) as { id: string }
    const bodyB = (await resB.json()) as { id: string }
    expect(bodyA.id).toBe(bodyB.id)
  })

  it('enforces Products SKU 409 conflict and Users email 409 conflict', async () => {
    const token = await signInAs('admin@example.com', 'Admin123!')

    const skuCreate = await fetch('/v1/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        sku: 'UNIQUE-SKU-100',
        name: '测试新品',
        categoryId: 'cat_01',
        priceCents: 19900,
        stock: 10,
        status: 'active',
        description: null,
      }),
    })
    expect(skuCreate.status).toBe(201)

    const skuConflict = await fetch('/v1/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        sku: 'UNIQUE-SKU-100',
        name: '重复 SKU 商品',
        categoryId: 'cat_01',
        priceCents: 29900,
        stock: 5,
        status: 'draft',
        description: null,
      }),
    })
    expect(skuConflict.status).toBe(409)

    const emailConflict = await fetch('/v1/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({
        name: '重复邮箱用户',
        email: 'admin@example.com',
        role: 'viewer',
        status: 'active',
        emailVerified: true,
      }),
    })
    expect(emailConflict.status).toBe(409)
  })

  it('seeds deterministic Faker dataset across pagination and 7d/30d/90d overview windows', async () => {
    const seedA = buildSeedDataset()
    const seedB = buildSeedDataset()
    expect(seedA.users).toHaveLength(40)
    expect(seedA.categories).toHaveLength(16)
    expect(seedA.products).toHaveLength(100)
    expect(seedA.orders).toHaveLength(200)
    expect(seedA.users.map((u) => u.email)).toEqual(seedB.users.map((u) => u.email))
    expect(seedA.products.map((p) => p.sku)).toEqual(seedB.products.map((p) => p.sku))

    const token = await signInAs('admin@example.com', 'Admin123!')

    const [usersRes, productsRes, ordersRes] = await Promise.all([
      fetch('/v1/users?page=2&pageSize=20', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/v1/products?page=3&pageSize=20', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/v1/orders?page=4&pageSize=25', { headers: { Authorization: `Bearer ${token}` } }),
    ])

    const usersPayload = (await usersRes.json()) as { items: unknown[]; meta: { total: number } }
    const productsPayload = (await productsRes.json()) as {
      items: unknown[]
      meta: { total: number }
    }
    const ordersPayload = (await ordersRes.json()) as { items: unknown[]; meta: { total: number } }

    expect(usersPayload.meta.total).toBe(40)
    expect(usersPayload.items).toHaveLength(20)
    expect(productsPayload.meta.total).toBe(100)
    expect(productsPayload.items).toHaveLength(20)
    expect(ordersPayload.meta.total).toBe(200)
    expect(ordersPayload.items).toHaveLength(25)

    const overviewPayloads = await Promise.all(
      (['7d', '30d', '90d'] as const).map(async (range) => {
        const ovRes = await fetch(`/v1/overview?range=${range}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        expect(ovRes.status).toBe(200)
        return (await ovRes.json()) as {
          kpis: { orderCount: number; revenueCents: number }
          categoryDistribution: unknown[]
        }
      }),
    )

    for (const ov of overviewPayloads) {
      expect(ov.kpis.orderCount).toBeGreaterThan(0)
      expect(ov.kpis.revenueCents).toBeGreaterThan(0)
      expect(ov.categoryDistribution.length).toBeGreaterThan(0)
    }
  })

  it('supports repeated AND query-builder filters, isNull operators, and string match operators', async () => {
    const token = await signInAs('admin@example.com', 'Admin123!')

    const andRangeRes = await fetch('/v1/products?filter[priceCents]=>=10000&filter[priceCents]=<=50000&pageSize=100', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(andRangeRes.status).toBe(200)
    const rangeBody = (await andRangeRes.json()) as {
      items: Array<{ priceCents: number }>
    }
    expect(rangeBody.items.length).toBeGreaterThan(0)
    expect(rangeBody.items.every((p) => p.priceCents >= 10000 && p.priceCents <= 50000)).toBe(true)

    const nullParentRes = await fetch('/v1/categories?filter[parentId]=isNull:true&pageSize=100', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(nullParentRes.status).toBe(200)
    const nullParentBody = (await nullParentRes.json()) as {
      items: Array<{ parentId: string | null }>
    }
    expect(nullParentBody.items.length).toBeGreaterThan(0)
    expect(nullParentBody.items.every((c) => c.parentId === null)).toBe(true)

    const notNullParentRes = await fetch('/v1/categories?filter[parentId]=isNull:false&pageSize=100', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(notNullParentRes.status).toBe(200)
    const notNullBody = (await notNullParentRes.json()) as {
      items: Array<{ parentId: string | null }>
    }
    expect(notNullBody.items.length).toBeGreaterThan(0)
    expect(notNullBody.items.every((c) => c.parentId !== null)).toBe(true)

    const prefixOrderRes = await fetch('/v1/orders?filter[orderNo]=^=ORD-&pageSize=10', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(prefixOrderRes.status).toBe(200)
    const prefixBody = (await prefixOrderRes.json()) as {
      items: Array<{ orderNo: string }>
    }
    expect(prefixBody.items.length).toBeGreaterThan(0)
    expect(prefixBody.items.every((o) => o.orderNo.startsWith('ORD-'))).toBe(true)

    const badNumRes = await fetch('/v1/products?filter[priceCents]=<>abc', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(badNumRes.status).toBe(400)

    const showcaseOrderRes = await fetch('/v1/showcase/orders?preset=archived')
    expect(showcaseOrderRes.status).toBe(200)
    const showcaseOrder = (await showcaseOrderRes.json()) as { id: string; orderNo: string; status: string }
    expect(showcaseOrder.orderNo).toBe('ORD-2025-1029')
    expect(showcaseOrder.status).toBe('archived')

    const serviceDateRes = await fetch(
      '/v1/showcase/services?filter[updatedAt]=<=2099-12-31&filter[code]=<>NONEXISTENT',
    )
    expect(serviceDateRes.status).toBe(200)
    const serviceDateBody = (await serviceDateRes.json()) as { items: unknown[] }
    expect(serviceDateBody.items.length).toBeGreaterThan(0)
  })
})
