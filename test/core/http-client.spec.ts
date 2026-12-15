import { http as mswHttp, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { type ApiError, isApiError } from '@/lib/api-error'
import { http, httpDownload, registerHttpAuthHandlers } from '@/lib/http'

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  registerHttpAuthHandlers({
    getAccessToken: () => null,
    refreshToken: async () => null,
    onAuthFailure: () => {},
  })
})
afterAll(() => server.close())

describe('http client (api.md §3 & §5)', () => {
  it('sends standard headers and handles 204 No Content', async () => {
    let seenRequestId: string | null = null
    let seenIdempotencyKey: string | null = null

    server.use(
      mswHttp.delete('/v1/items/1', ({ request }) => {
        seenRequestId = request.headers.get('x-request-id')
        seenIdempotencyKey = request.headers.get('Idempotency-Key')
        return new HttpResponse(null, { status: 204 })
      }),
    )

    registerHttpAuthHandlers({
      getAccessToken: () => 'tok_1',
      refreshToken: async () => null,
      onAuthFailure: () => {},
    })

    const result = await http.delete('/items/1')
    expect(result).toBeUndefined()
    expect(seenRequestId).toMatch(/^req_/)
    expect(seenIdempotencyKey).toHaveLength(36)
  })

  it('performs single-flight refresh on concurrent 401 responses and retries', async () => {
    let token = 'expired_token'
    const refreshSpy = vi.fn<() => Promise<string | null>>(async () => {
      token = 'fresh_token'
      return token
    })

    registerHttpAuthHandlers({
      getAccessToken: () => token,
      refreshToken: refreshSpy,
      onAuthFailure: () => {},
    })

    server.use(
      mswHttp.get('/v1/protected', ({ request }) => {
        if (request.headers.get('Authorization') !== 'Bearer fresh_token') {
          return HttpResponse.json({ code: 'AUTH_TOKEN_INVALID', message: 'Expired' }, { status: 401 })
        }
        return HttpResponse.json({ ok: true })
      }),
    )

    const [a, b] = await Promise.all([http.get<{ ok: boolean }>('/protected'), http.get<{ ok: boolean }>('/protected')])

    expect(a.ok).toBe(true)
    expect(b.ok).toBe(true)
    expect(refreshSpy).toHaveBeenCalledTimes(1)
  })

  it('parses 422 field errors and does not retry 403 Forbidden', async () => {
    const onForbidden = vi.fn<(error: ApiError) => void>()
    registerHttpAuthHandlers({
      getAccessToken: () => 'tok_viewer',
      refreshToken: async () => null,
      onAuthFailure: () => {},
      onForbidden,
    })

    server.use(
      mswHttp.post('/v1/categories', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_FAILED',
            message: 'Validation failed',
            errors: { slug: ['Slug already taken'] },
          },
          { status: 422 },
        ),
      ),
      mswHttp.delete('/v1/categories/1', () =>
        HttpResponse.json({ code: 'FORBIDDEN', message: 'Forbidden' }, { status: 403 }),
      ),
    )

    await expect(http.post('/categories', { slug: 'bad' })).rejects.toSatisfy(
      (err: unknown) => isApiError(err) && err.isValidationError && err.errors?.slug?.[0] === 'Slug already taken',
    )

    await expect(http.delete('/categories/1')).rejects.toSatisfy((err: unknown) => isApiError(err) && err.isForbidden)
    expect(onForbidden).toHaveBeenCalledTimes(1)
  })

  it('invokes onAuthFailure when post-refresh retry still returns 401', async () => {
    const onAuthFailure = vi.fn<() => void>()
    const refreshSpy = vi.fn<() => Promise<string | null>>(async () => 'new_token_but_rejected')

    registerHttpAuthHandlers({
      getAccessToken: () => 'old_token',
      refreshToken: refreshSpy,
      onAuthFailure,
    })

    server.use(
      mswHttp.get('/v1/always-unauthorized', () =>
        HttpResponse.json({ code: 'AUTH_TOKEN_INVALID', message: 'Still invalid' }, { status: 401 }),
      ),
    )

    await expect(http.get('/always-unauthorized')).rejects.toSatisfy(
      (err: unknown) => isApiError(err) && err.isUnauthorized,
    )
    expect(refreshSpy).toHaveBeenCalledTimes(1)
    expect(onAuthFailure).toHaveBeenCalledTimes(1)
  })

  it('retries 429/503 responses honoring Retry-After for GET and idempotent mutations', async () => {
    let getAttempts = 0
    let postAttempts = 0
    const seenPostKeys: Array<string | null> = []

    registerHttpAuthHandlers({
      getAccessToken: () => 'tok_1',
      refreshToken: async () => null,
      onAuthFailure: () => {},
    })

    server.use(
      mswHttp.get('/v1/flaky', () => {
        getAttempts += 1
        if (getAttempts < 3) {
          return HttpResponse.json(
            { code: 'RATE_LIMITED', message: 'Slow down' },
            { status: 429, headers: { 'Retry-After': '0.01' } },
          )
        }
        return HttpResponse.json({ recovered: true })
      }),
      mswHttp.post('/v1/flaky-write', ({ request }) => {
        postAttempts += 1
        seenPostKeys.push(request.headers.get('Idempotency-Key'))
        if (postAttempts === 1) {
          return HttpResponse.json(
            { code: 'UNAVAILABLE', message: 'Try again' },
            { status: 503, headers: { 'Retry-After': '0.01' } },
          )
        }
        return HttpResponse.json({ created: true }, { status: 201 })
      }),
    )

    const getResult = await http.get<{ recovered: boolean }>('/flaky')
    expect(getResult.recovered).toBe(true)
    expect(getAttempts).toBe(3)

    const postResult = await http.post<{ created: boolean }>('/flaky-write', { name: 'test' })
    expect(postResult.created).toBe(true)
    expect(postAttempts).toBe(2)
    expect(seenPostKeys[0]).toHaveLength(36)
    expect(seenPostKeys[0]).toBe(seenPostKeys[1])
  })

  it('preserves Accept: */* on httpDownload requests instead of forcing application/json', async () => {
    let seenAccept: string | null = null
    server.use(
      mswHttp.get('/v1/export.xlsx', ({ request }) => {
        seenAccept = request.headers.get('Accept')
        return new HttpResponse(new Uint8Array([80, 75, 3, 4]), {
          status: 200,
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename="orders.xlsx"',
          },
        })
      }),
    )

    const result = await httpDownload('/export.xlsx')
    expect(seenAccept).toBe('*/*')
    expect(result.filename).toBe('orders.xlsx')
  })
})
