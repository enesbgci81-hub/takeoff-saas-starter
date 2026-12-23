import type { SubscriptionStatus } from '@prisma/client'

export type CheckoutInput = {
  userId: string
  email: string
  customerId?: string | null
  planCode: string
  priceId?: string | null
  successUrl: string
  cancelUrl: string
}

export type SubscriptionSync = {
  type: 'subscription.sync'
  userId?: string
  customerId: string
  subscriptionId: string
  planCode?: string
  priceId?: string
  status: SubscriptionStatus
  currentPeriodEnd: Date | null
  cancelAtPeriodEnd: boolean
}

export type SubscriptionEnded = {
  type: 'subscription.ended'
  subscriptionId: string
}

export type BillingEvent = SubscriptionSync | SubscriptionEnded

export interface PaymentProvider {
  readonly name: string
  createCheckout(input: CheckoutInput): Promise<{ url: string }>
  createPortal(input: { customerId: string; returnUrl: string }): Promise<{ url: string }>
  cancel(subscriptionId: string): Promise<void>
  parseWebhook(payload: Buffer, headers: Record<string, string | string[] | undefined>): Promise<BillingEvent | null>
}
