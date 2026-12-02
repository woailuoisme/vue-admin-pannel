import { http } from 'msw'
import { z } from 'zod'
import { ordersCollection, usersCollection } from '../db'
import {
  errorResponse,
  handleQueryError,
  jsonResponse,
  parseBodyWithZod,
  requireAdmin,
  requireAuth,
  sanitizeUser,
  withIdempotency,
} from '../middleware'
import { executeQuery } from '../query-engine'

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

function findUserByEmail(email: string) {
  const target = normalizeEmail(email)
  return usersCollection.all().find((u) => normalizeEmail(u.email) === target)
}

const createUserSchema = z.object({
  name: z.string().trim().min(1, '姓名不能为空').max(60),
  email: z.email('请输入有效的邮箱地址'),
  password: z.string().min(6, '初始密码至少 6 位').default('User123!'),
  role: z.enum(['admin', 'viewer']).default('viewer'),
  status: z.enum(['active', 'banned']).default('active'),
  emailVerified: z.boolean().default(true),
})

const patchUserSchema = z.object({
  name: z.string().trim().min(1, '姓名不能为空').max(60).optional(),
  email: z.email('请输入有效的邮箱地址').optional(),
  role: z.enum(['admin', 'viewer']).optional(),
  status: z.enum(['active', 'banned']).optional(),
  emailVerified: z.boolean().optional(),
})

export const userHandlers = [
  http.get('/v1/users', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    try {
      const sanitized = usersCollection.all().map(sanitizeUser)
      const result = executeQuery(sanitized, new URL(request.url), {
        resourceName: 'users',
        filterableFields: {
          role: 'exact',
          status: 'exact',
          emailVerified: 'boolean',
          name: 'text',
          email: 'text',
          lastLoginAt: 'date',
          createdAt: 'date',
        },
        sortableFields: ['createdAt', 'lastLoginAt', 'name', 'email'],
        searchableFields: ['name', 'email'],
        defaultSort: '-createdAt',
      })

      return jsonResponse(result, 200, request)
    } catch (error) {
      return handleQueryError(error, request)
    }
  }),

  http.get('/v1/users/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const user = usersCollection.findFirst((q) => q.where({ id: String(params.id) }))
    if (!user) {
      return errorResponse(404, 'NOT_FOUND', '用户不存在', request)
    }
    return jsonResponse(sanitizeUser(user), 200, request)
  }),

  http.post('/v1/users', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const parsed = await parseBodyWithZod(request, createUserSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const normalizedEmail = normalizeEmail(parsed.data.email)
      const duplicate = findUserByEmail(normalizedEmail)
      if (duplicate) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: `邮箱 "${normalizedEmail}" 已被注册` },
        }
      }

      const now = new Date().toISOString()
      const created = await usersCollection.create({
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        name: parsed.data.name,
        email: normalizedEmail,
        password: parsed.data.password,
        role: parsed.data.role,
        status: parsed.data.status,
        emailVerified: parsed.data.emailVerified,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      })

      return { status: 201, body: sanitizeUser(created) }
    })
  }),

  http.patch('/v1/users/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    const parsed = await parseBodyWithZod(request, patchUserSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const existing = usersCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '用户不存在' },
        }
      }

      if (id === auth.user.id && parsed.data.status === 'banned') {
        return { status: 409, body: { code: 'CONFLICT', message: '无法封禁当前已登录账号' } }
      }

      const nextEmail = parsed.data.email !== undefined ? normalizeEmail(parsed.data.email) : undefined
      if (nextEmail && nextEmail !== normalizeEmail(existing.email)) {
        const duplicate = findUserByEmail(nextEmail)
        if (duplicate) {
          return {
            status: 409,
            body: { code: 'CONFLICT', message: `邮箱 "${nextEmail}" 已被其他用户使用` },
          }
        }
      }

      const updated = await usersCollection.update((q) => q.where({ id }), {
        data(draft) {
          if (parsed.data.name !== undefined) draft.name = parsed.data.name
          if (nextEmail !== undefined) draft.email = nextEmail
          if (parsed.data.role !== undefined) draft.role = parsed.data.role
          if (parsed.data.status !== undefined) draft.status = parsed.data.status
          if (parsed.data.emailVerified !== undefined) {
            draft.emailVerified = parsed.data.emailVerified
          }
          draft.updatedAt = new Date().toISOString()
        },
      })

      return { status: 200, body: sanitizeUser(updated!) }
    })
  }),

  http.delete('/v1/users/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    return withIdempotency(request, auth.user.id, async () => {
      if (id === auth.user.id) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: '无法删除当前已登录账号' },
        }
      }

      const existing = usersCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '用户不存在' },
        }
      }

      const hasOrders = ordersCollection.findFirst((q) => q.where({ userId: id }))
      if (hasOrders) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: '该用户存在历史订单，请改用封禁状态而非删除' },
        }
      }

      usersCollection.delete((q) => q.where({ id }))
      return { status: 204, body: null }
    })
  }),
]
