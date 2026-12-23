import { z } from 'zod'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { badRequest, notFound } from '../../lib/errors.js'
import { isActive, publicPlan, publicSubscription } from '../../lib/serialize.js'
import { planSchema, subscriptionSchema, urlSchema } from '../schemas.js'
import { createBillingService } from './service.js'
import { checkoutPage, formatPrice, returnPage } from './mock-page.js'
import type { MockProvider } from './providers/mock.js'

type Options = { mock?: MockProvider }

const billingRoutes: FastifyPluginAsyncZod<Options> = async (app, { mock }) => {
  const billing = createBillingService(app)
  const returnUrl = (status: string) => `${app.config.PUBLIC_URL}/billing/return?status=${status}`

  app.get('/plans', { schema: { tags: ['billing'], response: { 200: z.array(planSchema) } } }, async () => {
    const plans = await app.db.plan.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } })
    return plans.map(publicPlan)
  })

  app.get(
    '/subscription',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['billing'],
        security: [{ bearerAuth: [] }],
        response: { 200: z.object({ active: z.boolean(), subscription: subscriptionSchema.nullable() }) },
      },
    },
    async (request) => {
      const subscription = await app.db.subscription.findUnique({
        where: { userId: request.user.sub },
        include: { plan: true },
      })
      return {
        active: isActive(subscription),
        subscription: subscription ? publicSubscription(subscription) : null,
      }
    },
  )

  app.post(
    '/checkout',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['billing'],
        security: [{ bearerAuth: [] }],
        body: z.object({ planCode: z.string() }),
        response: { 200: urlSchema },
      },
    },
    async (request) => {
      const plan = await app.db.plan.findUnique({ where: { code: request.body.planCode } })
      if (!plan || !plan.active) throw notFound('Plan not found')
      if (plan.priceCents === 0) throw badRequest('Free plan does not need a checkout', 'plan_not_purchasable')

      const user = await app.db.user.findUniqueOrThrow({
        where: { id: request.user.sub },
        include: { subscription: true },
      })
      if (isActive(user.subscription) && user.subscription?.planId === plan.id) {
        throw badRequest('You are already on this plan', 'already_subscribed')
      }

      return app.payments.createCheckout({
        userId: user.id,
        email: user.email,
        customerId: user.subscription?.providerCustomerId,
        planCode: plan.code,
        priceId: plan.stripePriceId,
        successUrl: returnUrl('success'),
        cancelUrl: returnUrl('canceled'),
      })
    },
  )

  app.post(
    '/portal',
    {
      onRequest: [app.authenticate],
      schema: { tags: ['billing'], security: [{ bearerAuth: [] }], response: { 200: urlSchema } },
    },
    async (request) => {
      const subscription = await app.db.subscription.findUnique({ where: { userId: request.user.sub } })
      if (!subscription?.providerCustomerId) throw badRequest('No billing account yet', 'no_customer')
      return app.payments.createPortal({
        customerId: subscription.providerCustomerId,
        returnUrl: returnUrl('portal'),
      })
    },
  )

  app.post(
    '/cancel',
    {
      onRequest: [app.authenticate],
      schema: {
        tags: ['billing'],
        security: [{ bearerAuth: [] }],
        response: { 200: subscriptionSchema },
      },
    },
    async (request) => {
      const subscription = await app.db.subscription.findUnique({ where: { userId: request.user.sub } })
      if (!subscription?.providerSubscriptionId || !isActive(subscription)) {
        throw badRequest('No active subscription', 'no_subscription')
      }

      await app.payments.cancel(subscription.providerSubscriptionId)
      const updated = await app.db.subscription.update({
        where: { id: subscription.id },
        data: { cancelAtPeriodEnd: true },
        include: { plan: true },
      })
      return publicSubscription(updated)
    },
  )

  app.get(
    '/return',
    { schema: { hide: true, querystring: z.object({ status: z.string().default('success') }) } },
    async (request, reply) => reply.type('text/html').send(returnPage(request.query.status)),
  )

  await app.register(async (webhooks) => {
    webhooks.removeAllContentTypeParsers()
    webhooks.addContentTypeParser('*', { parseAs: 'buffer' }, (_request, body, done) => done(null, body))

    webhooks.post('/webhook', { schema: { hide: true } }, async (request) => {
      const event = await app.payments.parseWebhook(request.body as Buffer, request.headers)
      if (event) await billing.apply(event)
      return { received: true }
    })
  })

  if (mock) {
    app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_request, _body, done) =>
      done(null, {}),
    )

    app.get(
      '/mock/checkout/:session',
      { schema: { hide: true, params: z.object({ session: z.string() }) } },
      async (request, reply) => {
        const checkout = mock.peek(request.params.session)
        if (!checkout) throw notFound('Checkout session expired')

        const plan = await app.db.plan.findUniqueOrThrow({ where: { code: checkout.planCode } })
        return reply.type('text/html').send(
          checkoutPage({
            session: request.params.session,
            planName: plan.name,
            price: formatPrice(plan.priceCents, plan.currency, plan.interval),
            cancelUrl: checkout.cancelUrl,
          }),
        )
      },
    )

    app.post(
      '/mock/checkout/:session',
      { schema: { hide: true, params: z.object({ session: z.string() }) } },
      async (request, reply) => {
        const checkout = mock.take(request.params.session)
        if (!checkout) throw notFound('Checkout session expired')

        await billing.activateMock(checkout.userId, checkout.planCode)
        return reply.redirect(checkout.successUrl, 303)
      },
    )
  }
}

export default billingRoutes
