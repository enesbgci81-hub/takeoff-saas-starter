import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { badRequest, notFound } from '../../lib/errors.js'
import { publicSubscription, publicUser } from '../../lib/serialize.js'
import { pageQuery, subscriptionSchema, userSchema } from '../schemas.js'
import { createPushService } from '../push/service.js'

const adminUserSchema = userSchema.extend({
  disabled: z.boolean(),
  devices: z.number(),
  subscription: subscriptionSchema.nullable(),
})

const campaignSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  audience: z.string(),
  targetUserId: z.string().nullable(),
  sentCount: z.number(),
  failedCount: z.number(),
  createdAt: z.string(),
})

const paged = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), total: z.number(), page: z.number(), pageSize: z.number() })

const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.requireAdmin)

  const push = createPushService(app)
  const secured = { tags: ['admin'], security: [{ bearerAuth: [] }] }
  const withRelations = { subscription: { include: { plan: true } }, _count: { select: { devices: true } } } as const

  type UserWithRelations = Prisma.UserGetPayload<{ include: typeof withRelations }>

  const toAdminUser = (user: UserWithRelations) => ({
    ...publicUser(user),
    disabled: user.disabled,
    devices: user._count.devices,
    subscription: user.subscription ? publicSubscription(user.subscription) : null,
  })

  app.get(
    '/stats',
    {
      schema: {
        ...secured,
        response: {
          200: z.object({
            users: z.number(),
            newUsersThisWeek: z.number(),
            activeSubscriptions: z.number(),
            mrrCents: z.number(),
            devices: z.number(),
            signups: z.array(z.object({ date: z.string(), count: z.number() })),
          }),
        },
      },
    },
    async () => {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

      const [users, newUsersThisWeek, active, devices, recent] = await Promise.all([
        app.db.user.count(),
        app.db.user.count({ where: { createdAt: { gte: weekAgo } } }),
        app.db.subscription.findMany({
          where: { status: { in: ['ACTIVE', 'TRIALING'] } },
          include: { plan: true },
        }),
        app.db.device.count(),
        app.db.user.findMany({ where: { createdAt: { gte: monthAgo } }, select: { createdAt: true } }),
      ])

      const mrrCents = active.reduce((sum, { plan }) => {
        const monthly = plan.interval === 'year' ? plan.priceCents / 12 : plan.priceCents
        return sum + Math.round(monthly)
      }, 0)

      const byDay = new Map<string, number>()
      for (let i = 29; i >= 0; i--) {
        byDay.set(new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), 0)
      }
      for (const { createdAt } of recent) {
        const day = createdAt.toISOString().slice(0, 10)
        if (byDay.has(day)) byDay.set(day, byDay.get(day)! + 1)
      }

      return {
        users,
        newUsersThisWeek,
        activeSubscriptions: active.length,
        mrrCents,
        devices,
        signups: [...byDay].map(([date, count]) => ({ date, count })),
      }
    },
  )

  app.get(
    '/users',
    { schema: { ...secured, querystring: pageQuery, response: { 200: paged(adminUserSchema) } } },
    async (request) => {
      const { page, pageSize, search } = request.query
      const where: Prisma.UserWhereInput = search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}

      const [items, total] = await Promise.all([
        app.db.user.findMany({
          where,
          include: withRelations,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        app.db.user.count({ where }),
      ])

      return { items: items.map(toAdminUser), total, page, pageSize }
    },
  )

  app.patch(
    '/users/:id',
    {
      schema: {
        ...secured,
        params: z.object({ id: z.string() }),
        body: z.object({
          role: z.enum(['USER', 'ADMIN']).optional(),
          disabled: z.boolean().optional(),
        }),
        response: { 200: adminUserSchema },
      },
    },
    async (request) => {
      if (request.params.id === request.user.sub && (request.body.role === 'USER' || request.body.disabled)) {
        throw badRequest('You cannot demote or disable yourself', 'self_update')
      }

      const exists = await app.db.user.findUnique({ where: { id: request.params.id }, select: { id: true } })
      if (!exists) throw notFound('User not found')

      const user = await app.db.user.update({
        where: { id: request.params.id },
        data: request.body,
        include: withRelations,
      })
      if (request.body.disabled) await app.tokens.revokeAll(user.id)

      return toAdminUser(user)
    },
  )

  app.get(
    '/subscriptions',
    {
      schema: {
        ...secured,
        querystring: pageQuery.extend({
          status: z.enum(['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'INCOMPLETE']).optional(),
        }),
        response: {
          200: paged(subscriptionSchema.extend({ user: z.object({ id: z.string(), email: z.string() }) })),
        },
      },
    },
    async (request) => {
      const { page, pageSize, status, search } = request.query
      const where: Prisma.SubscriptionWhereInput = {
        ...(status ? { status } : {}),
        ...(search ? { user: { email: { contains: search, mode: 'insensitive' } } } : {}),
      }

      const [items, total] = await Promise.all([
        app.db.subscription.findMany({
          where,
          include: { plan: true, user: { select: { id: true, email: true } } },
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        app.db.subscription.count({ where }),
      ])

      return {
        items: items.map((item) => ({ ...publicSubscription(item), user: item.user })),
        total,
        page,
        pageSize,
      }
    },
  )

  app.get(
    '/push',
    { schema: { ...secured, querystring: pageQuery, response: { 200: paged(campaignSchema) } } },
    async (request) => {
      const { page, pageSize } = request.query
      const [items, total] = await Promise.all([
        app.db.pushCampaign.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
        app.db.pushCampaign.count(),
      ])
      return {
        items: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
        total,
        page,
        pageSize,
      }
    },
  )

  app.post(
    '/push',
    {
      schema: {
        ...secured,
        body: z.object({
          title: z.string().trim().min(1).max(100),
          body: z.string().trim().min(1).max(500),
          audience: z.enum(['all', 'subscribers', 'user']),
          userId: z.string().optional(),
        }),
        response: { 201: campaignSchema },
      },
    },
    async (request, reply) => {
      const { title, body, audience, userId } = request.body
      if (audience === 'user' && !userId) throw badRequest('userId is required for a single user push')

      const campaign = await push.send(
        audience === 'user' ? { type: 'user', userId: userId! } : { type: audience },
        { title, body },
        request.user.sub,
      )

      reply.code(201)
      return { ...campaign, createdAt: campaign.createdAt.toISOString() }
    },
  )
}

export default adminRoutes
