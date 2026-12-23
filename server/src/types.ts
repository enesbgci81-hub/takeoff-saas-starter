import type { Config } from './config.js'
import type { Db } from './db.js'
import type { GoogleVerifier } from './modules/auth/google.js'
import type { TokenService } from './modules/auth/tokens.js'
import type { PaymentProvider } from './modules/billing/providers/types.js'
import type { PushSender } from './modules/push/providers/types.js'

declare module 'fastify' {
  interface FastifyInstance {
    config: Config
    db: Db
    google: GoogleVerifier
    tokens: TokenService
    payments: PaymentProvider
    push: PushSender
  }
}
