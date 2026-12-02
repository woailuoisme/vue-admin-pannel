import { http } from 'msw'
import { z } from 'zod'
import { ensureSeeded, usersCollection } from '../db'
import {
  errorResponse,
  getRefreshSessionUserId,
  issueAccessToken,
  jsonResponse,
  parseBodyWithZod,
  requireAuth,
  revokeAccessToken,
  sanitizeUser,
  setRefreshSessionUser,
} from '../middleware'

const signInSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码长度至少为 6 位'),
})

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, '姓名至少 2 个字符').max(60, '姓名最多 60 个字符'),
  email: z.email('请输入有效的邮箱地址'),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, '请输入当前密码'),
  newPassword: z.string().min(6, '新密码长度至少为 6 位'),
})

export const authHandlers = [
  http.post('/v1/auth/sign-in/email', async ({ request }) => {
    await ensureSeeded()
    const parsed = await parseBodyWithZod(request, signInSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const { email, password } = parsed.data
    const normalizedEmail = email.trim().toLowerCase()
    const user = usersCollection.all().find((item) => item.email.trim().toLowerCase() === normalizedEmail)
    if (!user || user.password !== password) {
      return errorResponse(401, 'INVALID_CREDENTIALS', '邮箱或密码错误', request)
    }

    if (user.status === 'banned') {
      return errorResponse(403, 'USER_BANNED', '该账号已被封禁，请联系管理员', request)
    }

    const now = new Date().toISOString()
    const updated = await usersCollection.update((q) => q.where({ id: user.id }), {
      data(draft) {
        draft.lastLoginAt = now
        draft.updatedAt = now
      },
    })

    const activeUser = updated ?? user
    const accessToken = issueAccessToken(activeUser.id)
    setRefreshSessionUser(activeUser.id)

    return jsonResponse(
      {
        accessToken,
        expiresIn: 900,
        user: sanitizeUser(activeUser),
      },
      200,
      request,
    )
  }),

  http.post('/v1/auth/refresh', async ({ request }) => {
    await ensureSeeded()
    const refreshUserId = getRefreshSessionUserId()
    if (!refreshUserId) {
      return errorResponse(401, 'REFRESH_TOKEN_MISSING', '登录会话已失效，请重新登录', request)
    }

    const user = usersCollection.findFirst((q) => q.where({ id: refreshUserId }))
    if (!user || user.status === 'banned') {
      setRefreshSessionUser(null)
      return errorResponse(401, 'REFRESH_TOKEN_INVALID', '登录会话无效，请重新登录', request)
    }

    const accessToken = issueAccessToken(user.id)
    return jsonResponse(
      {
        accessToken,
        expiresIn: 900,
        user: sanitizeUser(user),
      },
      200,
      request,
    )
  }),

  http.post('/v1/auth/sign-out', async ({ request }) => {
    const authHeader = request.headers.get('Authorization')
    if (authHeader?.startsWith('Bearer ')) {
      revokeAccessToken(authHeader.slice('Bearer '.length).trim())
    }
    setRefreshSessionUser(null)
    return jsonResponse(null, 204, request)
  }),

  http.get('/v1/users/me', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }
    return jsonResponse(sanitizeUser(auth.user), 200, request)
  }),

  http.patch('/v1/users/me', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }

    const parsed = await parseBodyWithZod(request, updateProfileSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const nextEmail = parsed.data.email.trim().toLowerCase()
    const conflict = usersCollection.all().find((item) => item.email.trim().toLowerCase() === nextEmail)
    if (conflict && conflict.id !== auth.user.id) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        email: ['该邮箱已被其他账号使用'],
      })
    }

    const now = new Date().toISOString()
    const updated = await usersCollection.update((q) => q.where({ id: auth.user.id }), {
      data(draft) {
        draft.name = parsed.data.name
        draft.email = nextEmail
        draft.updatedAt = now
      },
    })

    return jsonResponse(sanitizeUser(updated ?? auth.user), 200, request)
  }),

  http.post('/v1/auth/change-password', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }

    const parsed = await parseBodyWithZod(request, changePasswordSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    if (auth.user.password !== parsed.data.currentPassword) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        currentPassword: ['当前密码不正确'],
      })
    }

    if (parsed.data.newPassword === auth.user.password) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        newPassword: ['新密码不能与当前密码相同'],
      })
    }

    const now = new Date().toISOString()
    await usersCollection.update((q) => q.where({ id: auth.user.id }), {
      data(draft) {
        draft.password = parsed.data.newPassword
        draft.updatedAt = now
      },
    })

    return jsonResponse(null, 204, request)
  }),
]
