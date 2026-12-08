import { http } from 'msw'
import { z } from 'zod'
import { ensureSeeded, onMockDatabaseReset, usersCollection, type UserRecord } from '../db'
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

const OTP_TTL_MS = 5 * 60 * 1000
const OTP_COOLDOWN_MS = 60 * 1000
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000
const OTP_MAX_ATTEMPTS = 5

interface EmailOtpRecord {
  code: string
  expiresAt: number
  resendAvailableAt: number
  attempts: number
  locked: boolean
}

interface PasswordResetTokenRecord {
  userId: string
  email: string
  expiresAt: number
}

const emailOtpRecords = new Map<string, EmailOtpRecord>()
const passwordResetTokens = new Map<string, PasswordResetTokenRecord>()

export function resetEmailOtpState(): void {
  emailOtpRecords.clear()
  passwordResetTokens.clear()
}

onMockDatabaseReset(resetEmailOtpState)

const otpPurposeSchema = z.enum(['sign-in', 'reset-password'])

const signInSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  password: z.string().min(6, '密码长度至少为 6 位'),
  rememberMe: z.boolean().optional(),
})

const sendEmailOtpSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  purpose: otpPurposeSchema,
})

const verifyEmailOtpSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  otp: z.string().regex(/^\d{6}$/, '请输入 6 位数字验证码'),
  purpose: otpPurposeSchema,
})

const signInWithOtpSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  otp: z.string().regex(/^\d{6}$/, '请输入 6 位数字验证码'),
  rememberMe: z.boolean().optional(),
})

const resetPasswordWithOtpSchema = z.object({
  email: z.email('请输入有效的邮箱地址'),
  resetToken: z.string().min(1, '重置凭证无效或已过期，请重新验证'),
  newPassword: z.string().min(6, '新密码长度至少为 6 位'),
})

function buildOtpKey(email: string, purpose: z.infer<typeof otpPurposeSchema>): string {
  return `${purpose}:${email.trim().toLowerCase()}`
}

function generateNumericOtp(): string {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return String(100_000 + (buf[0]! % 900_000))
}

function findUserByEmail(email: string): UserRecord | undefined {
  const normalizedEmail = email.trim().toLowerCase()
  return usersCollection.all().find((item) => item.email.trim().toLowerCase() === normalizedEmail)
}

function requireActiveUserByEmail(
  email: string,
  request: Request,
): { ok: true; user: UserRecord } | { ok: false; response: ReturnType<typeof errorResponse> } {
  const user = findUserByEmail(email)
  if (!user) {
    return {
      ok: false,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        email: ['该邮箱尚未注册，请检查后重试'],
      }),
    }
  }

  if (user.status === 'banned') {
    return {
      ok: false,
      response: errorResponse(403, 'USER_BANNED', '该账号已被封禁，请联系管理员', request),
    }
  }

  return { ok: true, user }
}

async function issueUserSession(user: UserRecord, rememberMe: boolean, request: Request) {
  const now = new Date().toISOString()
  const updated = await usersCollection.update((q) => q.where({ id: user.id }), {
    data(draft) {
      draft.lastLoginAt = now
      draft.updatedAt = now
    },
  })

  const activeUser = updated ?? user
  const accessToken = issueAccessToken(activeUser.id)
  setRefreshSessionUser(activeUser.id, rememberMe)

  return jsonResponse(
    {
      accessToken,
      expiresIn: 900,
      user: sanitizeUser(activeUser),
    },
    200,
    request,
  )
}

function verifyOtpRecord(
  email: string,
  purpose: z.infer<typeof otpPurposeSchema>,
  otp: string,
  request: Request,
  consume = true,
) {
  const key = buildOtpKey(email, purpose)
  const record = emailOtpRecords.get(key)
  const now = Date.now()

  if (!record) {
    return {
      ok: false as const,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        otp: ['验证码已过期或不存在，请重新获取'],
      }),
    }
  }

  if (record.locked) {
    return {
      ok: false as const,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        otp: ['验证码错误次数过多，请重新获取'],
      }),
    }
  }

  if (record.expiresAt <= now) {
    if (record.resendAvailableAt <= now) {
      emailOtpRecords.delete(key)
    }
    return {
      ok: false as const,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        otp: ['验证码已过期或不存在，请重新获取'],
      }),
    }
  }

  if (record.code !== otp) {
    record.attempts += 1
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      record.locked = true
      return {
        ok: false as const,
        response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
          otp: ['验证码错误次数过多，请重新获取'],
        }),
      }
    }
    return {
      ok: false as const,
      response: errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        otp: ['验证码不正确，请检查后重试'],
      }),
    }
  }

  if (consume) {
    emailOtpRecords.delete(key)
  }
  return { ok: true as const }
}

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

    const { email, password, rememberMe } = parsed.data
    const user = findUserByEmail(email)
    if (!user || user.password !== password) {
      return errorResponse(401, 'INVALID_CREDENTIALS', '邮箱或密码错误', request)
    }

    if (user.status === 'banned') {
      return errorResponse(403, 'USER_BANNED', '该账号已被封禁，请联系管理员', request)
    }

    return issueUserSession(user, Boolean(rememberMe), request)
  }),

  http.post('/v1/auth/email-otp/send', async ({ request }) => {
    await ensureSeeded()
    const parsed = await parseBodyWithZod(request, sendEmailOtpSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const { email, purpose } = parsed.data
    const active = requireActiveUserByEmail(email, request)
    if (!active.ok) {
      return active.response
    }

    const key = buildOtpKey(email, purpose)
    const now = Date.now()
    const existing = emailOtpRecords.get(key)
    if (existing && existing.resendAvailableAt > now) {
      const waitSeconds = Math.ceil((existing.resendAvailableAt - now) / 1000)
      return errorResponse(429, 'RATE_LIMITED', `发送过于频繁，请在 ${waitSeconds} 秒后重试`, request, undefined, {
        'Retry-After': String(waitSeconds),
      })
    }

    const code = generateNumericOtp()
    emailOtpRecords.set(key, {
      code,
      expiresAt: now + OTP_TTL_MS,
      resendAvailableAt: now + OTP_COOLDOWN_MS,
      attempts: 0,
      locked: false,
    })

    return jsonResponse(
      {
        expiresIn: Math.floor(OTP_TTL_MS / 1000),
        cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
        debugOtp: code,
      },
      200,
      request,
    )
  }),

  http.post('/v1/auth/email-otp/verify', async ({ request }) => {
    await ensureSeeded()
    const parsed = await parseBodyWithZod(request, verifyEmailOtpSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const { email, otp, purpose } = parsed.data
    const active = requireActiveUserByEmail(email, request)
    if (!active.ok) {
      return active.response
    }

    const check = verifyOtpRecord(email, purpose, otp, request, purpose === 'reset-password')
    if (!check.ok) {
      return check.response
    }

    if (purpose === 'reset-password') {
      const resetToken = `rst_${crypto.randomUUID().replace(/-/g, '')}`
      passwordResetTokens.set(resetToken, {
        userId: active.user.id,
        email: active.user.email.trim().toLowerCase(),
        expiresAt: Date.now() + RESET_TOKEN_TTL_MS,
      })
      return jsonResponse({ verified: true, resetToken }, 200, request)
    }

    return jsonResponse({ verified: true }, 200, request)
  }),

  http.post('/v1/auth/sign-in/email-otp', async ({ request }) => {
    await ensureSeeded()
    const parsed = await parseBodyWithZod(request, signInWithOtpSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const { email, otp, rememberMe } = parsed.data
    const active = requireActiveUserByEmail(email, request)
    if (!active.ok) {
      return active.response
    }

    const check = verifyOtpRecord(email, 'sign-in', otp, request, true)
    if (!check.ok) {
      return check.response
    }

    return issueUserSession(active.user, Boolean(rememberMe), request)
  }),

  http.post('/v1/auth/email-otp/reset-password', async ({ request }) => {
    await ensureSeeded()
    const parsed = await parseBodyWithZod(request, resetPasswordWithOtpSchema)
    if (!parsed.ok) {
      return parsed.response
    }

    const { email, resetToken, newPassword } = parsed.data
    const normalizedEmail = email.trim().toLowerCase()
    const tokenRecord = passwordResetTokens.get(resetToken)
    if (!tokenRecord || tokenRecord.expiresAt <= Date.now() || tokenRecord.email !== normalizedEmail) {
      passwordResetTokens.delete(resetToken)
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        resetToken: ['重置凭证无效或已过期，请重新验证邮箱验证码'],
      })
    }

    const user = usersCollection.findFirst((q) => q.where({ id: tokenRecord.userId }))
    if (!user) {
      passwordResetTokens.delete(resetToken)
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        email: ['该邮箱尚未注册，请检查后重试'],
      })
    }

    if (user.status === 'banned') {
      passwordResetTokens.delete(resetToken)
      return errorResponse(403, 'USER_BANNED', '该账号已被封禁，请联系管理员', request)
    }

    if (newPassword === user.password) {
      return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
        newPassword: ['新密码不能与当前密码相同'],
      })
    }

    passwordResetTokens.delete(resetToken)
    const now = new Date().toISOString()
    await usersCollection.update((q) => q.where({ id: user.id }), {
      data(draft) {
        draft.password = newPassword
        draft.updatedAt = now
      },
    })

    return jsonResponse(null, 204, request)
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
    const conflict = findUserByEmail(nextEmail)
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
