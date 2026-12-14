import pg from 'pg'
import { createApp } from './app.mjs'
import { initialize } from './database.mjs'
import { clerkAuth } from './auth.mjs'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000,
})
db.on('error', err => console.error('Database connection failed', err.code))
try {
  await initialize(db)
} catch (err) {
  console.error('Database startup failed', err.code ?? err.name)
  await db.end()
  process.exit(1)
}
const app = createApp(db, process.env.RENDER === 'true', clerkAuth(process.env))
const server = app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => {
  console.log('Paludarium ready')
})
function stop() {
  server.close(() => void db.end())
}
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
