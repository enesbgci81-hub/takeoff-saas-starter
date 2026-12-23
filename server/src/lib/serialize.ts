import type { Plan, Subscription, User } from '@prisma/client'

export function publicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    locale: user.locale,
    role: user.role,
    hasPassword: user.passwordHash !== null,
    createdAt: user.createdAt.toISOString(),
  }
}

export function publicPlan(plan: Plan) {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description,
    priceCents: plan.priceCents,
    currency: plan.currency,
    interval: plan.interval,
    features: plan.features,
  }
}

export function publicSubscription(subscription: Subscription & { plan: Plan }) {
  return {
    id: subscription.id,
    status: subscription.status,
    provider: subscription.provider,
    plan: publicPlan(subscription.plan),
    currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  }
}

export const isActive = (subscription: Pick<Subscription, 'status'> | null | undefined) =>
  subscription?.status === 'ACTIVE' || subscription?.status === 'TRIALING'
