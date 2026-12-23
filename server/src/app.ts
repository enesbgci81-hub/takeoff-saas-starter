import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import type { Config } from './config.js'
import { createPrisma, type Db } from './db.js'
import { HttpError } from './lib/errors.js'
import authPlugin from './plugins/auth.js'
import authRoutes from './modules/auth/routes.js'
import { createGoogleVerifier, type GoogleVerifier } from './modules/auth/google.js'
import { createTokenService } from './modules/auth/tokens.js'
import usersRoutes from './modules/users/routes.js'
import billingRoutes from './modules/billing/routes.js'
import { createPaymentProvider } from './modules/billing/providers/index.js'
import type { PaymentProvider } from './modules/billing/providers/types.js'
import type { MockProvider } from './modules/billing/providers/mock.js'
import { createFcmSender } from './modules/push/providers/fcm.js'
import { createLogSender } from './modules/push/providers/log.js'
import type { PushSender } from './modules/push/providers/types.js'
import adminRoutes from './modules/admin/routes.js'
import './types.js'

export type AppOverrides = {
  db?: Db
  google?: GoogleVerifier
  payments?: PaymentProvider
  push?: PushSender
}

function loggerFor(config: Config): FastifyServerOptions['logger'] {
  if (config.NODE_ENV === 'test') return false
  if (config.NODE_ENV === 'development') {
    return { level: 'debug', transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname' } } }
  }
  return { level: 'info' }
}

export async function buildApp(config: Config, overrides: AppOverrides = {}) {
  const app = Fastify({ logger: loggerFor(config), trustProxy: true }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  const db = overrides.db ?? createPrisma(config.DATABASE_URL)
  let mock: MockProvider | undefined
  let payments = overrides.payments
  if (!payments) {
    const created = createPaymentProvider(config)
    payments = created.provider
    mock = created.mock
  }

  app.decorate('config', config)
  app.decorate('db', db)
  app.decorate('google', overrides.google ?? createGoogleVerifier(config.GOOGLE_CLIENT_IDS))
  app.decorate('payments', payments)
  app.decorate(
    'push',
    overrides.push ??
      (config.FIREBASE_SERVICE_ACCOUNT ? createFcmSender(config.FIREBASE_SERVICE_ACCOUNT) : createLogSender(app.log)),
  )

  if (!overrides.db) app.addHook('onClose', () => db.$disconnect())

  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cors, {
    origin: config.CORS_ORIGINS.length > 0 ? config.CORS_ORIGINS : config.NODE_ENV !== 'production',
    credentials: true,
  })
  await app.register(rateLimit, { global: false })

  await app.register(swagger, {
    openapi: {
      info: { title: 'Takeoff API', version: '0.1.0' },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({ error: error.code, message: error.message })
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .code(400)
        .send({ error: 'validation_failed', message: 'Request is not valid', issues: error.validation })
    }
    if (error.statusCode === 429) {
      return reply.code(429).send({ error: 'rate_limited', message: 'Too many requests, slow down a bit' })
    }
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.code ?? 'error', message: error.message })
    }

    request.log.error(error)
    return reply.code(500).send({ error: 'internal', message: 'Something went wrong' })
  })

  app.get('/health', { schema: { hide: true } }, async () => {
    await db.$queryRaw`SELECT 1`
    return { ok: true }
  })

  await app.register(authPlugin)
  app.decorate('tokens', createTokenService(app))

  await app.register(authRoutes, { prefix: '/auth' })
  await app.register(usersRoutes, { prefix: '/me' })
  await app.register(billingRoutes, { prefix: '/billing', mock })
  await app.register(adminRoutes, { prefix: '/admin' })

  return app
}

export type App = Awaited<ReturnType<typeof buildApp>>
