import { describe, expect, it } from 'vitest'
import { bearer, db, register, useApp } from './helpers.js'

describe('me', () => {
  const ctx = useApp()

  it('updates the profile', async () => {
    const session = await register(ctx.app)
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: '/me',
      headers: bearer(session.accessToken),
      payload: { name: 'Jane Doe', locale: 'tr' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ name: 'Jane Doe', locale: 'tr' })
  })

  it('changes the password and signs out everywhere', async () => {
    const session = await register(ctx.app)
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/me/password',
      headers: bearer(session.accessToken),
      payload: { currentPassword: 'correct-horse', newPassword: 'battery-staple' },
    })
    expect(response.statusCode).toBe(204)

    const refresh = await ctx.app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    })
    expect(refresh.statusCode).toBe(401)
  })

  it('registers a device once per token', async () => {
    const session = await register(ctx.app)
    for (let i = 0; i < 2; i++) {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/me/devices',
        headers: bearer(session.accessToken),
        payload: { token: 'fcm-token-abcdef', platform: 'ANDROID' },
      })
      expect(response.statusCode).toBe(204)
    }
    expect(await db.device.count()).toBe(1)
  })

  it('deletes the account', async () => {
    const session = await register(ctx.app)
    const response = await ctx.app.inject({ method: 'DELETE', url: '/me', headers: bearer(session.accessToken) })
    expect(response.statusCode).toBe(204)
    expect(await db.user.count()).toBe(0)
  })
})
