import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { hashPassword, verifyPassword } from '../../lib/crypto.js'
import { badRequest, unauthorized } from '../../lib/errors.js'
import { publicUser } from '../../lib/serialize.js'
import { userSchema } from '../schemas.js'

const usersRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.authenticate)

  const secured = { tags: ['me'], security: [{ bearerAuth: [] }] }

  app.patch(
    '/',
    {
      schema: {
        ...secured,
        body: z.object({
          name: z.string().trim().min(1).max(80).optional(),
          avatarUrl: z.string().url().nullable().optional(),
          locale: z.enum(['en', 'tr']).optional(),
        }),
        response: { 200: userSchema },
      },
    },
    async (request) => {
      const user = await app.db.user.update({ where: { id: request.user.sub }, data: request.body })
      return publicUser(user)
    },
  )

  app.post(
    '/password',
    {
      schema: {
        ...secured,
        body: z.object({
          currentPassword: z.string().optional(),
          newPassword: z.string().min(8).max(128),
        }),
        response: { 204: z.null() },
      },
    },
    async (request, reply) => {
      const user = await app.db.user.findUniqueOrThrow({ where: { id: request.user.sub } })
      const { currentPassword, newPassword } = request.body

      if (user.passwordHash) {
        if (!currentPassword) throw badRequest('Current password is required', 'current_password_required')
        if (!(await verifyPassword(currentPassword, user.passwordHash))) {
          throw unauthorized('Current password is wrong', 'invalid_credentials')
        }
      }

      await app.db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } })
      await app.tokens.revokeAll(user.id)
      return reply.code(204).send(null)
    },
  )

  app.delete('/', { schema: { ...secured, response: { 204: z.null() } } }, async (request, reply) => {
    const subscription = await app.db.subscription.findUnique({ where: { userId: request.user.sub } })
    if (subscription?.providerSubscriptionId && subscription.status !== 'CANCELED') {
      await app.payments.cancel(subscription.providerSubscriptionId).catch((error) => {
        request.log.error({ error }, 'could not cancel subscription while deleting account')
      })
    }

    await app.db.user.delete({ where: { id: request.user.sub } })
    return reply.code(204).send(null)
  })

  app.post(
    '/devices',
    {
      schema: {
        ...secured,
        body: z.object({
          token: z.string().min(10),
          platform: z.enum(['ANDROID', 'IOS', 'WEB']),
        }),
        response: { 204: z.null() },
      },
    },
    async (request, reply) => {
      const { token, platform } = request.body
      await app.db.device.upsert({
        where: { token },
        update: { userId: request.user.sub, platform, lastSeenAt: new Date() },
        create: { token, platform, userId: request.user.sub },
      })
      return reply.code(204).send(null)
    },
  )

  app.delete(
    '/devices/:token',
    {
      schema: { ...secured, params: z.object({ token: z.string() }), response: { 204: z.null() } },
    },
    async (request, reply) => {
      await app.db.device.deleteMany({ where: { token: request.params.token, userId: request.user.sub } })
      return reply.code(204).send(null)
    },
  )
}

export default usersRoutes
