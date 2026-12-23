import type { FastifyBaseLogger } from 'fastify'
import type { PushSender } from './types.js'

export function createLogSender(logger: FastifyBaseLogger): PushSender {
  return {
    name: 'log',
    async send(tokens, message) {
      logger.info({ tokens: tokens.length, message }, 'push (log sender, FIREBASE_SERVICE_ACCOUNT not set)')
      return { sent: tokens.length, failed: 0, invalidTokens: [] }
    },
  }
}
