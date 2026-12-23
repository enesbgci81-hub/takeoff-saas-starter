import { cert, initializeApp, type App } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'
import type { PushSender } from './types.js'

const BATCH_SIZE = 500

const invalidCodes = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
])

export function createFcmSender(serviceAccountJson: string): PushSender {
  const credentials = JSON.parse(serviceAccountJson)
  const firebase: App = initializeApp({ credential: cert(credentials) }, 'takeoff')
  const messaging = getMessaging(firebase)

  return {
    name: 'fcm',

    async send(tokens, message) {
      const result = { sent: 0, failed: 0, invalidTokens: [] as string[] }

      for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
        const batch = tokens.slice(i, i + BATCH_SIZE)
        const response = await messaging.sendEachForMulticast({
          tokens: batch,
          notification: { title: message.title, body: message.body },
          data: message.data,
        })

        result.sent += response.successCount
        result.failed += response.failureCount
        response.responses.forEach((item, index) => {
          if (item.error && invalidCodes.has(item.error.code)) result.invalidTokens.push(batch[index]!)
        })
      }

      return result
    },
  }
}
