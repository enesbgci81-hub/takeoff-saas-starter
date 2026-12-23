import { describe, expect, it } from 'vitest'
import { bearer, db, register, useApp } from './helpers.js'

describe('auth', () => {
  const ctx = useApp()

  it('registers and returns a session', async () => {
    const session = await register(ctx.app)
    expect(session.accessToken).toBeTruthy()
    expect(session.refreshToken).toBeTruthy()

    const me = await ctx.app.inject({ method: 'GET', url: '/auth/me', headers: bearer(session.accessToken) })
    expect(me.statusCode).toBe(200)
    expect(me.json()).toMatchObject({ email: 'jane@example.com', role: 'USER', hasPassword: true })
  })

  it('rejects a duplicate email', async () => {
    await register(ctx.app)
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'JANE@example.com', password: 'another-password' },
    })
    expect(response.statusCode).toBe(409)
    expect(response.json().error).toBe('email_taken')
  })

  it('validates the body', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'nope', password: '123' },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error).toBe('validation_failed')
  })

  it('logs in with the right password only', async () => {
    await register(ctx.app)

    const wrong = await ctx.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'jane@example.com', password: 'wrong-password' },
    })
    expect(wrong.statusCode).toBe(401)

    const right = await ctx.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'jane@example.com', password: 'correct-horse' },
    })
    expect(right.statusCode).toBe(200)
  })

  it('rotates refresh tokens and detects reuse', async () => {
    const session = await register(ctx.app)

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    })
    expect(first.statusCode).toBe(200)
    const rotated = first.json().refreshToken
    expect(rotated).not.toBe(session.refreshToken)

    const reused = await ctx.app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    })
    expect(reused.statusCode).toBe(401)
    expect(reused.json().error).toBe('refresh_token_reused')

    const afterReuse = await ctx.app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: rotated },
    })
    expect(afterReuse.statusCode).toBe(401)
  })

  it('revokes the refresh token on logout', async () => {
    const session = await register(ctx.app)
    const logout = await ctx.app.inject({
      method: 'POST',
      url: '/auth/logout',
      payload: { refreshToken: session.refreshToken },
    })
    expect(logout.statusCode).toBe(204)

    const refresh = await ctx.app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    })
    expect(refresh.statusCode).toBe(401)
  })

  it('signs in with google and links an existing email', async () => {
    const existing = await register(ctx.app, 'linked@example.com')

    const response = await ctx.app.inject({
      method: 'POST',
      url: '/auth/google',
      payload: { idToken: 'google-123:linked@example.com' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().user.id).toBe(existing.user.id)

    const user = await db.user.findUniqueOrThrow({ where: { id: existing.user.id } })
    expect(user.googleId).toBe('google-123')
  })

  it('blocks disabled accounts', async () => {
    const session = await register(ctx.app)
    await db.user.update({ where: { id: session.user.id }, data: { disabled: true } })

    const me = await ctx.app.inject({ method: 'GET', url: '/auth/me', headers: bearer(session.accessToken) })
    expect(me.statusCode).toBe(401)
  })
})
