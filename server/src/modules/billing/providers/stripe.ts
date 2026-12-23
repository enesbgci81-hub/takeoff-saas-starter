import Stripe from 'stripe'
import type { SubscriptionStatus } from '@prisma/client'
import { badRequest } from '../../../lib/errors.js'
import type { BillingEvent, PaymentProvider } from './types.js'

const statusMap: Record<string, SubscriptionStatus> = {
  trialing: 'TRIALING',
  active: 'ACTIVE',
  past_due: 'PAST_DUE',
  unpaid: 'PAST_DUE',
  canceled: 'CANCELED',
  incomplete: 'INCOMPLETE',
  incomplete_expired: 'CANCELED',
  paused: 'PAST_DUE',
}

export function createStripeProvider(secretKey: string, webhookSecret: string): PaymentProvider {
  const stripe = new Stripe(secretKey)

  function toSync(subscription: Stripe.Subscription, userId?: string): BillingEvent {
    const item = subscription.items.data[0]
    const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id

    return {
      type: 'subscription.sync',
      userId: userId ?? subscription.metadata.userId,
      customerId,
      subscriptionId: subscription.id,
      priceId: item?.price.id,
      planCode: subscription.metadata.planCode,
      status: statusMap[subscription.status] ?? 'INCOMPLETE',
      currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    }
  }

  return {
    name: 'stripe',

    async createCheckout(input) {
      if (!input.priceId) throw badRequest(`Plan ${input.planCode} has no Stripe price`, 'plan_not_purchasable')

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{ price: input.priceId, quantity: 1 }],
        client_reference_id: input.userId,
        ...(input.customerId ? { customer: input.customerId } : { customer_email: input.email }),
        subscription_data: { metadata: { userId: input.userId, planCode: input.planCode } },
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        allow_promotion_codes: true,
      })

      if (!session.url) throw new Error('Stripe did not return a checkout url')
      return { url: session.url }
    },

    async createPortal({ customerId, returnUrl }) {
      const session = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: returnUrl })
      return { url: session.url }
    },

    async cancel(subscriptionId) {
      await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true })
    },

    async parseWebhook(payload, headers) {
      const signature = headers['stripe-signature']
      if (typeof signature !== 'string') throw badRequest('Missing stripe-signature header')

      let event: Stripe.Event
      try {
        event = stripe.webhooks.constructEvent(payload, signature, webhookSecret)
      } catch {
        throw badRequest('Invalid Stripe signature', 'invalid_signature')
      }

      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object
          if (session.mode !== 'subscription' || !session.subscription) return null
          const id = typeof session.subscription === 'string' ? session.subscription : session.subscription.id
          const subscription = await stripe.subscriptions.retrieve(id)
          return toSync(subscription, session.client_reference_id ?? undefined)
        }
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          return toSync(event.data.object)
        case 'customer.subscription.deleted':
          return { type: 'subscription.ended', subscriptionId: event.data.object.id }
        default:
          return null
      }
    },
  }
}
