import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { PGlite } from '@electric-sql/pglite'
import { createApp } from '../server/app.mjs'
import { initialize } from '../server/database.mjs'

const state = {
  format: 1,
  camera: { mode:'manual', x:-8, y:9, turn:-15, zoom:4.25, tour:0 },
  settings: { motion:false, bubbles:true, paused:false },
  clock: { mode:'fixed', hour:6, day:3, weather:'mist' },
  stones: Array.from({length:6}, (_,i)=>[i,1,0,0,0,1]),
}

test('Postgres saves are private, revision checked and restricted to paludarium', async t => {
  const db = new PGlite()
  t.after(()=>db.close())
  await initialize(db)
  await initialize(db)
  const server = createApp(db, true).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const get = cookie=>fetch(url+'/api/habitat', {headers:{cookie}})
  const put = (cookie,revision,data=state,extra={})=>fetch(url+'/api/habitat',{
    method:'PUT',headers:{cookie,'Content-Type':'application/json',...extra},
    body:JSON.stringify({revision,state:data}),
  })
  assert.equal((await fetch(url+'/healthz')).status,200)
  assert.equal((await fetch(url+'/.env.local')).status,404)
  const first = await get('')
  const session = first.headers.get('set-cookie')
  assert.match(session,/^__Host-paludarium=/)
  assert.match(session,/HttpOnly; Secure; SameSite=Lax/)
  assert.equal(first.headers.get('cache-control'),'no-store')
  const cookie = session.split(';')[0]
  assert.deepEqual(await first.json(),{revision:0,state:null,elapsed:0})
  assert.equal((await put('',0)).status,401)
  assert.equal((await put(cookie,0,state,{'sec-fetch-site':'cross-site'})).status,403)
  assert.equal((await put(cookie,0,{...state,owner:'other'})).status,400)
  assert.equal((await put(cookie,0,{...state,camera:{...state.camera,zoom:50}})).status,400)
  assert.equal((await put(cookie,0,{...state,extra:'a'.repeat(9000)})).status,413)
  assert.deepEqual(await (await put(cookie,0)).json(),{revision:1})
  assert.equal((await put(cookie,0)).status,409)
  const next = {...state,clock:{...state.clock,weather:'rain'}}
  assert.deepEqual(await (await put(cookie,1,next)).json(),{revision:2})
  assert.equal((await put(cookie,1)).status,409)
  await db.query("UPDATE paludarium.habitats SET saved_at = now() - interval '2 minutes'")
  const saved = await (await get(cookie)).json()
  assert.deepEqual(saved.state,next)
  assert.equal(saved.revision,2)
  assert.ok(saved.elapsed>=119 && saved.elapsed<130)
  assert.equal((await (await get('')).json()).state,null)
  const { rows } = await db.query("SELECT to_regclass('public.habitats') AS wrong, owner_hash FROM paludarium.habitats")
  assert.equal(rows.length,1)
  assert.equal(rows[0].wrong,null)
  assert.ok(!cookie.includes(rows[0].owner_hash))
})
