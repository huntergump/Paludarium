import { createRemoteJWKSet, jwtVerify } from 'jose'
import { parsePublishableKey } from '@clerk/shared/keys'

export function clerkAuth(env, signingKeys) {
  const publishableKey = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  if (!publishableKey) return null
  const domain = parsePublishableKey(publishableKey)?.frontendApi
  if (!domain || !/^[a-z0-9.-]+$/i.test(domain)) throw new Error('Invalid Clerk publishable key')
  // Only trust keys from this deployment's configured Clerk instance. The
  // remote key set is cached and refreshed on rotation by jose.
  const issuer = 'https://' + domain
  const keys = signingKeys ?? createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer))
  const origin = env.APP_ORIGIN || env.RENDER_EXTERNAL_URL
  if (env.RENDER === 'true' && !origin) throw new Error('Missing Render service URL')
  const appOrigin = origin && new URL(origin).origin

  async function authenticate(header, host) {
    const token = /^Bearer (\S+)$/i.exec(header)?.[1]
    if (!token) return null
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
    const party = appOrigin || (local && 'http://' + host)
    if (!party) return null
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer, algorithms: ['RS256'], typ: 'JWT', clockTolerance: 5,
        requiredClaims: ['exp', 'nbf', 'iat', 'sid', 'sub', 'azp'],
      })
      if (payload.azp !== party || typeof payload.sid !== 'string' || !payload.sid.startsWith('sess_') ||
          !payload.sub?.startsWith('user_') || (payload.sts && payload.sts !== 'active')) return null
      return { provider: 'clerk', issuer, subject: payload.sub }
    } catch {
      return null
    }
  }
  return { authenticate, publishableKey, issuer }
}

export function contentPolicy(auth) {
  const policy = [
    "default-src 'self'", "style-src 'self' 'unsafe-inline'",
    "frame-ancestors 'none'", "base-uri 'none'",
    "img-src 'self' data: blob:" + (auth ? " https://img.clerk.com" : ""),
  ]
  if (auth) {
    const protect = 'https://*.protect.clerk.com'
    const frames = 'https://challenges.cloudflare.com ' + protect
    policy.push(
      "script-src 'self' " + auth.issuer + ' ' + frames,
      "connect-src 'self' " + auth.issuer + ' ' + protect + ':*',
      "frame-src " + frames, "worker-src 'self' blob:",
    )
  }
  return policy.join('; ')
}
