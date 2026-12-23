import type { FastifyInstance } from 'fastify'
import type { BillingEvent } from './providers/types.js'

export function createBillingService(app: FastifyInstance) {
  async function findPlan(event: { planCode?: string; priceId?: string }) {
    if (event.priceId) {
      const plan = await app.db.plan.findUnique({ where: { stripePriceId: event.priceId } })
      if (plan) return plan
    }
    if (event.planCode) return app.db.plan.findUnique({ where: { code: event.planCode } })
    return null
  }

  async function apply(event: BillingEvent) {
    if (event.type === 'subscription.ended') {
      await app.db.subscription.updateMany({
        where: { providerSubscriptionId: event.subscriptionId },
        data: { status: 'CANCELED', cancelAtPeriodEnd: false },
      })
      return
    }

    const plan = await findPlan(event)
    if (!plan) {
      app.log.warn({ event }, 'billing event for unknown plan')
      return
    }

    const userId =
      event.userId ?? (await app.db.subscription.findFirst({ where: { providerCustomerId: event.customerId } }))?.userId
    if (!userId) {
      app.log.warn({ event }, 'billing event without a known user')
      return
    }

    const data = {
      planId: plan.id,
      status: event.status,
      provider: app.payments.name,
      providerCustomerId: event.customerId,
      providerSubscriptionId: event.subscriptionId,
      currentPeriodEnd: event.currentPeriodEnd,
      cancelAtPeriodEnd: event.cancelAtPeriodEnd,
    }

    await app.db.subscription.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    })
  }

  async function activateMock(userId: string, planCode: string) {
    const periodEnd = new Date()
    periodEnd.setMonth(periodEnd.getMonth() + 1)

    await apply({
      type: 'subscription.sync',
      userId,
      customerId: `mock_cus_${userId}`,
      subscriptionId: `mock_sub_${userId}_${Date.now()}`,
      planCode,
      status: 'ACTIVE',
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
    })
  }

  return { apply, activateMock }
}
