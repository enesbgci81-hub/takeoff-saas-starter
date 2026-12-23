import { describe, expect, it } from 'vitest'
import { bearer, db, register, registerAdmin, sentPushes, useApp } from './helpers.js'

describe('admin', () => {
  const ctx = useApp()

  it('is closed to regular users', async () => {
    const session = await register(ctx.app)
    const response = await ctx.app.inject({ method: 'GET', url: '/admin/stats', headers: bearer(session.accessToken) })
    expect(response.statusCode).toBe(403)
  })

  it('returns stats', async () => {
    const admin = await registerAdmin(ctx.app)
    await register(ctx.app, 'someone@example.com')

    const response = await ctx.app.inject({ method: 'GET', url: '/admin/stats', headers: bearer(admin.accessToken) })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ users: 2, newUsersThisWeek: 2, activeSubscriptions: 0, mrrCents: 0 })
    expect(response.json().signups).toHaveLength(30)
  })

  it('searches users', async () => {
    const admin = await registerAdmin(ctx.app)
    await register(ctx.app, 'find-me@example.com')
    await register(ctx.app, 'other@example.com')

    const response = await ctx.app.inject({
      method: 'GET',
      url: '/admin/users?search=find',
      headers: bearer(admin.accessToken),
    })
    expect(response.json().total).toBe(1)
    expect(response.json().items[0].email).toBe('find-me@example.com')
  })

  it('disables a user', async () => {
    const admin = await registerAdmin(ctx.app)
    const user = await register(ctx.app, 'bad@example.com')

    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/admin/users/${user.user.id}`,
      headers: bearer(admin.accessToken),
      payload: { disabled: true },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().disabled).toBe(true)

    const me = await ctx.app.inject({ method: 'GET', url: '/auth/me', headers: bearer(user.accessToken) })
    expect(me.statusCode).toBe(401)
  })

  it('does not let an admin demote themselves', async () => {
    const admin = await registerAdmin(ctx.app)
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/admin/users/${admin.user.id}`,
      headers: bearer(admin.accessToken),
      payload: { role: 'USER' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('sends a push and drops dead tokens', async () => {
    const admin = await registerAdmin(ctx.app)
    const user = await register(ctx.app, 'phone@example.com')
    await db.device.createMany({
      data: [
        { userId: user.user.id, token: 'alive-token-1', platform: 'ANDROID' },
        { userId: user.user.id, token: 'dead-token-1', platform: 'IOS' },
      ],
    })

    const response = await ctx.app.inject({
      method: 'POST',
      url: '/admin/push',
      headers: bearer(admin.accessToken),
      payload: { title: 'Hello', body: 'New feature is out', audience: 'all' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({ sentCount: 1, failedCount: 1, audience: 'all' })
    expect(sentPushes).toHaveLength(1)
    expect(await db.device.count()).toBe(1)

    const history = await ctx.app.inject({ method: 'GET', url: '/admin/push', headers: bearer(admin.accessToken) })
    expect(history.json().total).toBe(1)
  })
})
