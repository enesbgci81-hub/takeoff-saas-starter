import { describe, expect, it } from 'vitest'
import { bearer, register, useApp } from './helpers.js'

describe('billing', () => {
  const ctx = useApp()

  it('lists active plans in order', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/billing/plans' })
    expect(response.statusCode).toBe(200)
    expect(response.json().map((plan: { code: string }) => plan.code)).toEqual(['free', 'pro_monthly', 'pro_yearly'])
  })

  it('runs the mock checkout end to end', async () => {
    const session = await register(ctx.app)
    const headers = bearer(session.accessToken)

    const before = await ctx.app.inject({ method: 'GET', url: '/billing/subscription', headers })
    expect(before.json()).toEqual({ active: false, subscription: null })

    const checkout = await ctx.app.inject({
      method: 'POST',
      url: '/billing/checkout',
      headers,
      payload: { planCode: 'pro_monthly' },
    })
    expect(checkout.statusCode).toBe(200)
    const path = new URL(checkout.json().url).pathname

    const page = await ctx.app.inject({ method: 'GET', url: path })
    expect(page.statusCode).toBe(200)
    expect(page.body).toContain('Pro')

    const pay = await ctx.app.inject({
      method: 'POST',
      url: path,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: '',
    })
    expect(pay.statusCode).toBe(303)
    expect(pay.headers.location).toContain('/billing/return?status=success')

    const after = await ctx.app.inject({ method: 'GET', url: '/billing/subscription', headers })
    expect(after.json()).toMatchObject({
      active: true,
      subscription: { status: 'ACTIVE', plan: { code: 'pro_monthly' } },
    })

    const again = await ctx.app.inject({ method: 'POST', url: path, payload: {} })
    expect(again.statusCode).toBe(404)
  })

  it('does not check out the free plan', async () => {
    const session = await register(ctx.app)
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/billing/checkout',
      headers: bearer(session.accessToken),
      payload: { planCode: 'free' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('cancels at period end', async () => {
    const session = await register(ctx.app)
    const headers = bearer(session.accessToken)

    const checkout = await ctx.app.inject({
      method: 'POST',
      url: '/billing/checkout',
      headers,
      payload: { planCode: 'pro_yearly' },
    })
    await ctx.app.inject({ method: 'POST', url: new URL(checkout.json().url).pathname, payload: {} })

    const cancel = await ctx.app.inject({ method: 'POST', url: '/billing/cancel', headers })
    expect(cancel.statusCode).toBe(200)
    expect(cancel.json()).toMatchObject({ status: 'ACTIVE', cancelAtPeriodEnd: true })
  })
})
