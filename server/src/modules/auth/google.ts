import { OAuth2Client } from 'google-auth-library'
import { badRequest, unauthorized } from '../../lib/errors.js'

export type GoogleProfile = {
  googleId: string
  email: string
  name?: string
  avatarUrl?: string
}

export interface GoogleVerifier {
  verify(idToken: string): Promise<GoogleProfile>
}

export function createGoogleVerifier(clientIds: string[]): GoogleVerifier {
  const client = new OAuth2Client()

  return {
    async verify(idToken) {
      if (clientIds.length === 0) throw badRequest('Google sign-in is not configured', 'google_disabled')

      const ticket = await client.verifyIdToken({ idToken, audience: clientIds }).catch(() => {
        throw unauthorized('Google token could not be verified', 'invalid_google_token')
      })

      const payload = ticket.getPayload()
      if (!payload?.sub || !payload.email || !payload.email_verified) {
        throw unauthorized('Google account has no verified email', 'invalid_google_token')
      }

      return {
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        name: payload.name,
        avatarUrl: payload.picture,
      }
    },
  }
}
