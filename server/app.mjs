import { createHash, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { saveRequest } from '../src/save.ts'
import { load, lookupUser, save, signIn } from './database.mjs'
import { contentPolicy } from './auth.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))

export function createApp(db, hosted = false, auth = null) {
  const app = express()
  const policy = contentPolicy(auth)
  app.disable('x-powered-by')
  if (hosted) app.set('trust proxy', 1)
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Content-Security-Policy', policy)
    res.set('Referrer-Policy', 'same-origin')
    next()
  })
  app.get('/healthz', async (_req, res) => {
    await db.query(`SELECT h.id FROM paludarium.habitats h
      JOIN paludarium.users u ON h.user_id=u.id JOIN paludarium.user_identities i ON i.user_id=u.id LIMIT 0`)
    res.sendStatus(200)
  })
  const name = hosted ? '__Host-paludarium' : 'paludarium'
  const cookie = new RegExp('(?:^|; *)' + name + '=([A-Za-z0-9_-]{43})(?:;|$)')
  app.use('/api', rateLimit({ windowMs: 60000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }))
  app.get('/api/config', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ publishableKey: auth?.publishableKey ?? null })
  })
  app.use('/api/habitat', async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const site = req.get('sec-fetch-site')
    if (site && site !== 'same-origin' && site !== 'none') return res.sendStatus(403)
    let id = cookie.exec(req.get('cookie') ?? '')?.[1]
    const hash = value => createHash('sha256').update(value).digest('hex')
    const options = { httpOnly: true, secure: hosted, sameSite: 'lax', path: '/' }
    const header = req.get('authorization')
    // Never fall back to the browser's guest cookie for an invalid session.
    if (header !== undefined) {
      const identity = await auth?.authenticate(header, req.get('host'))
      if (!identity) return res.sendStatus(401)
      if (req.method === 'POST') {
        const { userId, claimed } = await signIn(db, identity, id && hash(id))
        if (claimed) res.clearCookie(name, options)
        res.locals.owner = { userId }
      } else {
        const userId = await lookupUser(db, identity)
        if (!userId) return res.sendStatus(401)
        res.locals.owner = { userId }
      }
      return next()
    }
    if (req.method === 'POST') return res.sendStatus(401)
    if (req.method === 'GET') {
      id ??= randomBytes(32).toString('base64url')
      res.cookie(name, id, {
        ...options, maxAge: 365 * 86400000,
      })
    }
    if (!id) return res.sendStatus(401)
    res.locals.owner = { guestHash: hash(id) }
    next()
  })
  app.post('/api/habitat', async (_req, res) => {
    res.json(await load(db, res.locals.owner))
  })
  app.get('/api/habitat', async (_req, res) => {
    res.json(await load(db, res.locals.owner))
  })
  // Leave room for 100 events alongside a full radio scoreboard.
  app.put('/api/habitat', express.json({ limit: '32kb', inflate: false }), async (req, res) => {
    if (!req.is('application/json')) return res.sendStatus(415)
    const data = saveRequest.safeParse(req.body)
    if (!data.success) return res.sendStatus(400)
    const result = await save(db, res.locals.owner, data.data.revision, data.data.state)
    if (!result) return res.sendStatus(409)
    res.json(result)
  })
  app.use(express.static(dist, { dotfiles: 'deny' }))
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500) return res.sendStatus(err.status)
    console.error('Request failed', err.code ?? err.name)
    res.sendStatus(503)
  })
  return app
}
