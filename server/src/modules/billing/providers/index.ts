import type { Config } from '../../../config.js'
import { createMockProvider, type MockProvider } from './mock.js'
import { createStripeProvider } from './stripe.js'
import type { PaymentProvider } from './types.js'

export function createPaymentProvider(config: Config): { provider: PaymentProvider; mock?: MockProvider } {
  if (config.PAYMENT_PROVIDER === 'stripe') {
    return { provider: createStripeProvider(config.STRIPE_SECRET_KEY!, config.STRIPE_WEBHOOK_SECRET!) }
  }

  const mock = createMockProvider(config.PUBLIC_URL)
  return { provider: mock.provider, mock }
}
