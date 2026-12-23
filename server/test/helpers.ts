import { afterAll, beforeEach } from 'vitest'
import { buildApp, type App } from '../src/app.js'
import { loadConfig } from '../src/config.js'
import { createPrisma } from '../src/db.js'
import type { GoogleVerifier } from '../src/modules/auth/google.js'
import type { PushMessage, PushSender } from '../src/modules/push/providers/types.js'

export const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/takeoff_test'

export const db = createPrisma(databaseUrl)

export const sentPushes: { tokens: string[]; message: PushMessage }[] = []

const fakePush: PushSender = {
  name: 'fake',
  async send(tokens, message) {
    sentPushes.push({ tokens, message })
    const invalidTokens = tokens.filter((token) => token.startsWith('dead'))
    return { sent: tokens.length - invalidTokens.length, failed: invalidTokens.length, invalidTokens }
  },
}

const fakeGoogle: GoogleVerifier = {
  async verify(idToken) {
    const [googleId, email] = idToken.split(':')
    if (!googleId || !email) throw new Error('bad test token')
    return { googleId, email, name: 'Google User' }
  },
}

export async function createTestApp(): Promise<App> {
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    PUBLIC_URL: 'http://localhost:3000',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
  })
  return buildApp(config, { db, google: fakeGoogle, push: fakePush })
}

export async function resetDb() {
  await db.$executeRawUnsafe(
    'TRUNCATE "User", "RefreshToken", "Subscription", "Device", "PushCampaign", "Plan" RESTART IDENTITY CASCADE',
  )
  await db.plan.createMany({
    data: [
      { code: 'free', name: 'Free', priceCents: 0, features: [] },
      { code: 'pro_monthly', name: 'Pro', priceCents: 900, features: ['Everything'], sortOrder: 1 },
      { code: 'pro_yearly', name: 'Pro yearly', priceCents: 9000, interval: 'year', features: [], sortOrder: 2 },
    ],
  })
  sentPushes.length = 0
}

export function useApp() {
  const state = {} as { app: App }

  beforeEach(async () => {
    await resetDb()
    if (!state.app) state.app = await createTestApp()
  })

  afterAll(async () => {
    await state.app?.close()
  })

  return state
}

export async function register(app: App, email = 'jane@example.com', password = 'correct-horse') {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password, name: 'Jane' },
  })
  return response.json() as { user: { id: string }; accessToken: string; refreshToken: string }
}

export async function registerAdmin(app: App) {
  const session = await register(app, 'admin@example.com')
  await db.user.update({ where: { id: session.user.id }, data: { role: 'ADMIN' } })
  return session
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` })
