import type { FastifyInstance } from 'fastify'
import type { PushMessage } from './providers/types.js'

export type Audience = { type: 'all' } | { type: 'user'; userId: string } | { type: 'subscribers' }

export function createPushService(app: FastifyInstance) {
  async function tokensFor(audience: Audience) {
    const where =
      audience.type === 'user'
        ? { userId: audience.userId }
        : audience.type === 'subscribers'
          ? { user: { subscription: { status: { in: ['ACTIVE' as const, 'TRIALING' as const] } } } }
          : {}

    const devices = await app.db.device.findMany({ where, select: { token: true } })
    return devices.map((device) => device.token)
  }

  async function send(audience: Audience, message: PushMessage, createdById?: string) {
    const tokens = await tokensFor(audience)
    const result = tokens.length > 0 ? await app.push.send(tokens, message) : { sent: 0, failed: 0, invalidTokens: [] }

    if (result.invalidTokens.length > 0) {
      await app.db.device.deleteMany({ where: { token: { in: result.invalidTokens } } })
    }

    return app.db.pushCampaign.create({
      data: {
        title: message.title,
        body: message.body,
        audience: audience.type,
        targetUserId: audience.type === 'user' ? audience.userId : null,
        sentCount: result.sent,
        failedCount: result.failed,
        createdById,
      },
    })
  }

  return { send }
}
