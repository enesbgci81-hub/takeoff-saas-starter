import type { FastifyInstance } from 'fastify'
import type { User } from '@prisma/client'
import { randomToken, sha256 } from '../../lib/crypto.js'
import { unauthorized } from '../../lib/errors.js'

const DAY_MS = 24 * 60 * 60 * 1000

export function createTokenService(app: FastifyInstance) {
  const ttlMs = app.config.REFRESH_TOKEN_TTL_DAYS * DAY_MS

  async function storeRefreshToken(userId: string, familyId: string) {
    const token = randomToken()
    const record = await app.db.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + ttlMs),
      },
    })
    return { token, record }
  }

  async function issue(user: Pick<User, 'id' | 'role'>, familyId = randomToken(16)) {
    const accessToken = app.jwt.sign({ sub: user.id, role: user.role })
    const { token: refreshToken } = await storeRefreshToken(user.id, familyId)
    return { accessToken, refreshToken }
  }

  async function rotate(refreshToken: string) {
    const existing = await app.db.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    })

    if (!existing) throw unauthorized('Refresh token is invalid', 'invalid_refresh_token')

    if (existing.revokedAt) {
      await revokeFamily(existing.familyId)
      throw unauthorized('Refresh token was already used', 'refresh_token_reused')
    }

    if (existing.expiresAt < new Date() || existing.user.disabled) {
      throw unauthorized('Refresh token is invalid', 'invalid_refresh_token')
    }

    const accessToken = app.jwt.sign({ sub: existing.user.id, role: existing.user.role })
    const next = await storeRefreshToken(existing.userId, existing.familyId)
    await app.db.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedBy: next.record.id },
    })

    return { accessToken, refreshToken: next.token, user: existing.user }
  }

  async function revoke(refreshToken: string) {
    await app.db.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async function revokeFamily(familyId: string) {
    await app.db.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async function revokeAll(userId: string) {
    await app.db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  return { issue, rotate, revoke, revokeAll }
}

export type TokenService = ReturnType<typeof createTokenService>
