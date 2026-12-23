import { randomToken } from '../../../lib/crypto.js'
import type { PaymentProvider } from './types.js'

export type PendingCheckout = {
  userId: string
  planCode: string
  successUrl: string
  cancelUrl: string
}

export function createMockProvider(publicUrl: string) {
  const pending = new Map<string, PendingCheckout>()

  const provider: PaymentProvider = {
    name: 'mock',

    async createCheckout(input) {
      const session = randomToken(16)
      pending.set(session, {
        userId: input.userId,
        planCode: input.planCode,
        successUrl: input.successUrl,
        cancelUrl: input.cancelUrl,
      })
      return { url: `${publicUrl}/billing/mock/checkout/${session}` }
    },

    async createPortal({ returnUrl }) {
      return { url: returnUrl }
    },

    async cancel() {},

    async parseWebhook() {
      return null
    },
  }

  return {
    provider,
    peek(session: string) {
      return pending.get(session)
    },
    take(session: string) {
      const checkout = pending.get(session)
      pending.delete(session)
      return checkout
    },
  }
}

export type MockProvider = ReturnType<typeof createMockProvider>
