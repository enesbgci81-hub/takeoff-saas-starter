import fp from 'fastify-plugin'
import jwt from '@fastify/jwt'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Role } from '@prisma/client'
import { forbidden, unauthorized } from '../lib/errors.js'

export type AccessPayload = { sub: string; role: Role }

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessPayload
    user: AccessPayload
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
    requireAdmin: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

export default fp(async (app) => {
  await app.register(jwt, {
    secret: app.config.JWT_SECRET,
    sign: { expiresIn: app.config.ACCESS_TOKEN_TTL },
  })

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify()
    } catch {
      throw unauthorized('Access token is missing or expired', 'invalid_token')
    }

    const user = await app.db.user.findUnique({
      where: { id: request.user.sub },
      select: { disabled: true, role: true },
    })
    if (!user || user.disabled) throw unauthorized('Account is not available', 'account_unavailable')
    request.user.role = user.role
  })

  app.decorate('requireAdmin', async (request: FastifyRequest, reply: FastifyReply) => {
    await app.authenticate(request, reply)
    if (request.user.role !== 'ADMIN') throw forbidden('Admins only')
  })
})
