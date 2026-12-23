import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { hashPassword, verifyPassword } from '../../lib/crypto.js'
import { conflict, unauthorized } from '../../lib/errors.js'
import { publicUser } from '../../lib/serialize.js'
import { userSchema, sessionSchema } from '../schemas.js'

const credentials = z.object({
  email: z
    .string()
    .email()
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
})

const authRoutes: FastifyPluginAsyncZod = async (app) => {
  const { tokens } = app

  const limited = {
    config: { rateLimit: { max: app.config.NODE_ENV === 'test' ? 1000 : 10, timeWindow: '1 minute' } },
  }

  app.post(
    '/register',
    {
      ...limited,
      schema: {
        tags: ['auth'],
        body: credentials.extend({ name: z.string().trim().min(1).max(80).optional() }),
        response: { 201: sessionSchema },
      },
    },
    async (request, reply) => {
      const { email, password, name } = request.body

      const existing = await app.db.user.findUnique({ where: { email } })
      if (existing) throw conflict('An account with this email already exists', 'email_taken')

      const user = await app.db.user.create({
        data: { email, name, passwordHash: await hashPassword(password) },
      })

      reply.code(201)
      return { user: publicUser(user), ...(await tokens.issue(user)) }
    },
  )

  app.post(
    '/login',
    {
      ...limited,
      schema: {
        tags: ['auth'],
        body: credentials,
        response: { 200: sessionSchema },
      },
    },
    async (request) => {
      const { email, password } = request.body
      const user = await app.db.user.findUnique({ where: { email } })

      const valid = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : false
      if (!user || !valid) throw unauthorized('Email or password is wrong', 'invalid_credentials')
      if (user.disabled) throw unauthorized('Account is not available', 'account_unavailable')

      return { user: publicUser(user), ...(await tokens.issue(user)) }
    },
  )

  app.post(
    '/google',
    {
      ...limited,
      schema: {
        tags: ['auth'],
        body: z.object({ idToken: z.string().min(1) }),
        response: { 200: sessionSchema },
      },
    },
    async (request) => {
      const profile = await app.google.verify(request.body.idToken)

      const user =
        (await app.db.user.findUnique({ where: { googleId: profile.googleId } })) ??
        (await app.db.user.upsert({
          where: { email: profile.email },
          update: { googleId: profile.googleId },
          create: {
            email: profile.email,
            googleId: profile.googleId,
            name: profile.name,
            avatarUrl: profile.avatarUrl,
          },
        }))

      if (user.disabled) throw unauthorized('Account is not available', 'account_unavailable')
      return { user: publicUser(user), ...(await tokens.issue(user)) }
    },
  )

  app.post(
    '/refresh',
    {
      schema: {
        tags: ['auth'],
        body: z.object({ refreshToken: z.string().min(1) }),
        response: { 200: sessionSchema },
      },
    },
    async (request) => {
      const { user, ...pair } = await tokens.rotate(request.body.refreshToken)
      return { user: publicUser(user), ...pair }
    },
  )

  app.post(
    '/logout',
    {
      schema: {
        tags: ['auth'],
        body: z.object({ refreshToken: z.string().min(1) }),
        response: { 204: z.null() },
      },
    },
    async (request, reply) => {
      await tokens.revoke(request.body.refreshToken)
      return reply.code(204).send(null)
    },
  )

  app.get(
    '/me',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['auth'],
        security: [{ bearerAuth: [] }],
        response: { 200: userSchema },
      },
    },
    async (request) => {
      const user = await app.db.user.findUniqueOrThrow({ where: { id: request.user.sub } })
      return publicUser(user)
    },
  )
}

export default authRoutes
