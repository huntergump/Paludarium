import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { buildPublishableKey } from '@clerk/shared/keys'
import { clerkAuth } from '../server/auth.mjs'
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
  for(const fixedHour of [-.1,24,'day']){
    assert.equal((await put(cookie,0,{...state,clock:{...state.clock,mode:'cycle',fixedHour}})).status,400)
  }
  assert.equal((await put(cookie,0,{...state,extra:'a'.repeat(32768)})).status,413)
  assert.deepEqual(await (await put(cookie,0)).json(),{revision:1})
  assert.equal((await put(cookie,0)).status,409)
  // A guest save from before the first resident upgrades on the next write.
  const next = {...state,clock:{...state.clock,mode:'cycle',fixedHour:12,weather:'rain'},
    camera:{...state.camera,mode:'gus',zoom:5},
    gus:{site:'pool',temper:1,meals:7,today:2,day:3}}
  assert.equal((await put(cookie,1,{...next,gus:{...next.gus,temper:4}})).status,400)
  assert.deepEqual(await (await put(cookie,1,next)).json(),{revision:2})
  assert.equal((await put(cookie,1)).status,409)
  await db.query("UPDATE paludarium.habitats SET saved_at = now() - interval '2 minutes'")
  const saved = await (await get(cookie)).json()
  assert.deepEqual(saved.state,next)
  assert.equal(saved.revision,2)
  assert.ok(saved.elapsed>=119 && saved.elapsed<130)
  const gus={site:'pool',spot:[-3.47,4.1,-.62],hunger:52.5,crankiness:80,quiet:17.5,
    day:3,meals:7,today:2}
  for(const invalid of [{hunger:101},{crankiness:-1},{quiet:21},{spot:[90,4,0]}]){
    assert.equal((await put(cookie,2,{...state,gus:{...gus,...invalid}})).status,400)
  }
  const octa={spot:[1.7,-3.26,3.3],fun:45,hunger:17,meals:3,pokes:4,streak:2,best:3,
    games:3,wins:1,spotted:1,cooldown:123,beds:[0,0,94],jar:{x:50,z:6.84,age:5,told:false}}
  for(const invalid of [{fun:101},{streak:-1},{beds:[216]},{spot:[80,0,0]},
    {jar:{...octa.jar,x:65}},{jar:{...octa.jar,age:-1}},{jar:{...octa.jar,eaten:true}}]){
    assert.equal((await put(cookie,2,{...state,gus,octa:{...octa,...invalid}})).status,400)
  }
  const gandalf={perch:8.57,left:true,hunger:14,embarrassment:61,unseen:3.15,best:54,leaf:0,
    day:3,today:3,meals:8,record:4,gusRecord:5,wins:1,gusWins:1,clears:2,attempts:3}
  for(const invalid of [{embarrassment:101},{unseen:-1},{perch:33},{wins:1.2},{challenge:2},
    {trail:'missing'},{trail:'orchid',perch:38}]){
    assert.equal((await put(cookie,2,{...state,gus,octa,gandalf:{...gandalf,...invalid}})).status,400)
  }
  assert.deepEqual(await (await put(cookie,2,{...state,gus,octa,gandalf})).json(),{revision:3})
  assert.deepEqual((await (await get(cookie)).json()).state.gandalf,gandalf)
  assert.deepEqual((await (await get(cookie)).json()).state.octa,octa)
  assert.deepEqual((await (await get(cookie)).json()).state.gus,gus)
  const climb={...gandalf,trail:'orchid',perch:17.1}
  assert.deepEqual(await (await put(cookie,3,{...state,gus,octa,gandalf:climb})).json(),{revision:4})
  assert.deepEqual((await (await get(cookie)).json()).state.gandalf,climb)
  const stone={...gandalf,trail:'slate-spray-208-lily-ledge',perch:2.37}
    const scout={site:{edge:21,t:.32},goal:{edge:21,t:1},lane:'tree',job:'move',loot:'none',
      base:1,moves:4,known:-1,checked:10,
      shells:4,captures:5,tags:3,sprung:1,plan:0,lastTrap:7,balance:-2.4,wait:0,pause:0,dive:0}
    const crabs=[{...scout,trapKind:'spark',shock:.55,job:'retreat'},{...scout,site:{edge:2,t:.55},goal:{edge:4,t:.82},job:'retreat',caged:4,trapKind:'cage',
      loot:'none',trap:{edge:1,t:.73},shells:0}]
    for(const invalid of [{site:{edge:31,t:0}},{shells:-1},{loot:'gold'},{trap:{edge:1,t:2}},
      {known:-2},{base:5},{checked:32},{moves:-1},{caged:-1},{shock:2},{trapKind:'unknown'}]){
      assert.equal((await put(cookie,4,{...state,crabs:[{...scout,...invalid},crabs[1]]})).status,400)
    }
    assert.deepEqual(await (await put(cookie,4,{...state,gus,octa,gandalf:stone,crabs})).json(),{revision:5})
    assert.deepEqual((await (await get(cookie)).json()).state.crabs,crabs)
    const recruit={seed:49,role:'recon',team:0,loyalty:83,fear:4,hunger:62,tasks:3,meals:7,
      spot:[-4,-4.1,6],returning:true,intel:{base:3,defence:[7,-3],route:'tree',trap:{edge:4,t:.8}}}
    const wild={...recruit,team:-1,role:'wild',returning:false,seed:77,intel:{}}
    const contract={state:'active',pokes:3,left:197.5,rest:17}
    const shrimp=[{...recruit,deal:contract},{...wild,deal:{...contract,state:'immune',rest:0}},
      {...wild,seed:82,fear:99,deal:{state:'failed',pokes:0,left:0,rest:0}}]
    for(const invalid of [[recruit,{...recruit,seed:17}],[{...wild,team:0}],
      [shrimp[0],{...wild,deal:contract}],
      [shrimp[0],{...wild,deal:{...contract,state:'retreat'}}],
      ...[{left:721},{pokes:-1},{left:0},{state:'failed'},{state:'immune',pokes:0},{state:'retry'}]
        .map(changes=>[{...wild,deal:{...contract,...changes}}]),
      [{...recruit,loyalty:101}],[{...recruit,intel:{base:5}}],
      [1,2,3,4].map(seed=>({...wild,seed}))]){
      assert.equal((await put(cookie,5,{...state,shrimp:invalid})).status,400)
    }
    const crew=crabs.map(c=>({...c,intel:recruit.intel,meals:1,reports:7}))
    const aviator={seed:55,team:0,role:'recon',loyalty:37,fear:2,hunger:31,tasks:3,rescues:1,meals:2,
      spot:[-13,6,5],intel:{airDefence:[11,5],base:1},cool:3}
    for(const invalid of [[aviator,{...aviator,seed:2}],[{...aviator,rescues:4}],[{...aviator,spot:[1,-2,1]}],
      [{...aviator,team:-1}],Array.from({length:4},(_,seed)=>({...aviator,team:-1,role:'wild',seed}))]){
      assert.equal((await put(cookie,5,{...state,dragonflies:invalid})).status,400)
    }
    const settings={...state.settings,waterfall:65,wildlife:115,quietTalk:true}
    assert.equal((await put(cookie,5,{...state,settings:{...settings,waterfall:200}})).status,400)
    assert.deepEqual(await (await put(cookie,5,{...state,settings,gus,octa,gandalf:stone,crabs:crew,shrimp,dragonflies:[aviator]})).json(),{revision:6})
    const restored=(await (await get(cookie)).json()).state
    assert.deepEqual(restored.shrimp,shrimp)
    assert.deepEqual(restored.dragonflies,[aviator])
    assert.deepEqual(restored.settings,settings)
    assert.deepEqual(restored.crabs,crew)
    const at=(shell,edge=7)=>({site:{edge,t:.53789123456},shell})
    const fashion={
      seed:987654,day:3,serial:43,arrival:4.4,last:{day:2,score:91,winners:5},
      hermits:Array.from({length:5},(_,i)=>({...at(i+1,i===1?14:7),hunger:58,confidence:73,
        changes:5,meals:3,wins:1,heard:Array.from({length:48},(_,n)=>1e9+n)})),
      snails:Array.from({length:20},(_,i)=>({...at(24+i),hunger:22,meals:1,entry:1})),
      loose:Array.from({length:18},(_,i)=>at(6+i,1)),algae:Array(26).fill(25.25),
    }
    fashion.loose[0]={...at(6),buried:true}
    fashion.snails[0].site.edge=31
    fashion.hermits[1].site.edge=32
    const journal={day:3,start:[4,5],unseen:76.1,streak:3,buried:1,contract:{seed:49,deal:contract},
      last:{day:2,gus:2,gandalf:4,captures:[0,1],confidence:[91,73,91,66,72],unseen:29,streak:1,buried:2}}
    journal.highlights=[[150,'deal',49],[410,'missing',4]]
    journal.last.highlights=[[721,'salad',0]]
    journal.last.alibi='Gus'
    journal.last.missing=4
    const garden={serial:6,mode:'retreat',site:{edge:29,t:.42},goal:{edge:22,t:.704},
      tour:3,alibi:3,night:3,hunts:1,hunger:12,meals:3,time:5,budget:60,tries:1,
      choice:2,witness:'Vlad',target:-1,missing:{day:3,id:4,plant:10},
      crickets:Array.from({length:6},(_,i)=>({id:i+1,site:{edge:1,t:.5},plant:3,
        alertness:94,returnDay:i===3?5:0,hunger:24,meals:2}))}
    const events=Array.from({length:100},(_,i)=>[i<40?2:3,i,['headStart',i+1]])
    events[92]=[3,92,['runway',7,94]]
    events[93]=[3,93,['loss',{shrimp:35},'octa',null]]
    events[94]=[3,94,['promotion',{dragonfly:9},'vlad',2]]
    events[95]=[3,95,['interview',3,{shrimp:17}]]
    events[96]=[3,96,['salad',{dragonfly:55}]]
    events[97]=[3,100,['boop',true]]
    events[98]=[3,100,['shell',2,19]]
    events[99]=[3,104,['rumour','Gus likes being poked. 3 field tests!']]
    journal.events=events
    const full={...restored,fashion,journal,garden}
    for(const bad of [[...events,events[0]],[[0,0,['found']]],[[3,1440,['vladTag']]],
      [[3,2,['shell',5,9]]],[[3,2,['headStart',0]]],[[3,2,['rumour','A'.repeat(91)]]],
      [[3,2,['runway',32,98]]],[[3,2,['promotion',{dragonfly:9},'vlad',4]]],
      [[3,2,['hire',{cricket:4},'vlad','recon']]],[[3,2,['rivalry',0,0]]],
      [[3,2,['result',5,4,false]]],[[3,2,['invented']]],[[3,2,['part',12]]]]){
      assert.equal((await put(cookie,6,{...full,journal:{...journal,events:bad}})).status,400)
    }
    for(const invalid of [{site:{edge:7,t:.45}},{mode:'swimming'},{target:6},
      {crickets:garden.crickets.slice(1)},{crickets:garden.crickets.map(c=>({...c,id:1}))},
      {crickets:garden.crickets.map(c=>({...c,alertness:101}))}]){
      assert.equal((await put(cookie,6,{...full,garden:{...garden,...invalid}})).status,400)
    }
    for(const invalid of [{start:[-1,5]},{last:{...journal.last,day:3}},
      {highlights:[[1440,'jar',0]]},{highlights:[[15,'invented',0]]},{highlights:[[10,'missing',0]]},
      {highlights:Array(25).fill([10,'jar',0])},
      {last:{...journal.last,confidence:[102,80,66,77,68]}},{buried:-3}]){
      assert.equal((await put(cookie,6,{...full,journal:{...journal,...invalid}})).status,400)
    }
    for(const invalid of [{hermits:fashion.hermits.slice(1)},{snails:[...fashion.snails,fashion.snails[0]]},
      {loose:[at(2)]},{loose:[at(7,4)]},{algae:[-1]},{serial:42},
      {loose:[{...at(6,8),buried:true}]},{loose:[{...at(6,1),buried:true}]},
      {snails:[{...fashion.snails[0],...at(35,1)}]},{last:{day:3,winners:32,score:99}}]){
      assert.equal((await put(cookie,6,{...full,fashion:{...fashion,...invalid}})).status,400)
    }
    assert.ok(JSON.stringify(full).length>8192)
    assert.deepEqual(await (await put(cookie,6,full)).json(),{revision:7})
    assert.deepEqual((await (await get(cookie)).json()).state.fashion,fashion)
    assert.deepEqual((await (await get(cookie)).json()).state.garden,garden)
    assert.deepEqual((await (await get(cookie)).json()).state.journal,journal)
    assert.deepEqual((await (await get(cookie)).json()).state.gandalf,stone)

    // Stress the request budget with maximum-length rumours and a full leaderboard.
    const site={edge:2,t:.53},line='A'.repeat(90)
    const scores=Array.from({length:96},(_,i)=>[3300000001+i,'Snail '+(i+1),234,101,109,32])
    const drain={day:3,night:2,aware:true,recovered:false,heights:[1,2,3,4],tree:0,part:0,attempts:0,cargo:false,errand:-1,
      crew:Array(5).fill({site,goal:site,beat:'idle',wait:1,age:2,meter:55,hunger:32,today:2,total:5}),
      rumour:{line,age:2,quiet:1,heard:[],best:5,longest:23,serial:100},radio:{scores,rounds:[234,109]}}
    const archive=Array.from({length:32},(_,i)=>[2,i,['mantis','marlowe','duet',3300000001+i,100]])
    const large={...full,drain,journal:{...journal,archive,events:events.map(([,minute])=>[3,minute,['rumour',line]])}}
    assert.ok(Buffer.byteLength(JSON.stringify(large))>24*1024)
    assert.equal((await put(cookie,7,large)).status,200)
    const savedJournal=(await (await get(cookie)).json()).state.journal
    assert.deepEqual(savedJournal.events,large.journal.events)
    assert.deepEqual(savedJournal.archive,archive)
  assert.equal((await (await get('')).json()).state,null)
  const { rows } = await db.query("SELECT to_regclass('public.habitats') AS wrong, owner_hash FROM paludarium.habitats")
  assert.equal(rows.length,1)
  assert.equal(rows[0].wrong,null)
  assert.ok(!cookie.includes(rows[0].owner_hash))
})

test('verified sessions adopt an old guest save once and always use the same internal UUID', async t => {
  const db = new PGlite()
  t.after(()=>db.close())
  const guest='g'.repeat(43)
  const hash=createHash('sha256').update(guest).digest('hex')
  await db.exec(`CREATE SCHEMA paludarium;
    CREATE TABLE paludarium.habitats (
      owner_hash text PRIMARY KEY, revision integer NOT NULL DEFAULT 1,
      state jsonb NOT NULL, saved_at timestamptz NOT NULL DEFAULT now()
    )`)
  await db.query('INSERT INTO paludarium.habitats (owner_hash,revision,state) VALUES ($1,7,$2)',[hash,JSON.stringify(state)])
  await initialize(db)
  await initialize(db)

  // Verify signed session claims with local fixture keys, without a Clerk account.
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
  const auth=clerkAuth({
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:buildPublishableKey('fixture.clerk.accounts.dev'),
    APP_ORIGIN:'https://habitat.example',
  },publicKey)
  const server=createApp(db,false,auth).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const api='http://127.0.0.1:'+server.address().port+'/api/'
  const fixture=(extra={})=>{
    const now=Math.floor(Date.now()/1000)
    const json=data=>Buffer.from(JSON.stringify(data)).toString('base64url')
    const payload={iss:auth.issuer,sub:'user_1',sid:'sess_1',azp:'https://habitat.example',
      nbf:now-10,iat:now,exp:now+60,sts:'active',...extra}
    const data=json({alg:'RS256',kid:'fixture',typ:'JWT'})+'.'+json(payload)
    return 'Bearer '+data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
  }
  const request=(method,authorization,cookie='',body)=>fetch(api+'habitat',{
    method,headers:{...(authorization?{authorization}:{}),cookie,'Content-Type':'application/json'},
    body:body && JSON.stringify(body),
  })
  const cookie='paludarium='+guest
  const first=fixture()
  const second=fixture({sub:'user_2',sid:'sess_2'})
  assert.deepEqual(await (await fetch(api+'config')).json(),{publishableKey:auth.publishableKey})
  assert.equal((await (await request('GET',null,cookie)).json()).revision,7)
  for(const token of [null,'Bearer invalid',fixture({azp:'https://other.example'}),
      fixture({iss:'https://other.clerk.accounts.dev'}),fixture({exp:0}),fixture({sts:'pending'})]){
    assert.equal((await request('POST',token,cookie)).status,401)
  }
  assert.equal((await db.query('SELECT * FROM paludarium.users')).rows.length,0)
  const opens=await Promise.all([request('POST',first,cookie),request('POST',first,cookie)])
  for(const opened of opens){
    assert.equal(opened.status,200)
    const saved=await opened.json()
    assert.deepEqual(saved.state,state)
    assert.equal(saved.revision,7)
  }
  assert.equal(opens.filter(r=>r.headers.has('set-cookie')).length,1)
  const {rows}=await db.query(`SELECT u.id, i.subject, h.owner_hash
    FROM paludarium.users u JOIN paludarium.user_identities i ON i.user_id=u.id
    JOIN paludarium.habitats h ON h.user_id=u.id`)
  assert.equal(rows.length,1)
  assert.match(rows[0].id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(rows[0].subject,'user_1')
  assert.equal(rows[0].owner_hash,null)
  assert.equal((await (await request('GET',null,cookie)).json()).state,null)
  assert.equal((await request('PUT','Bearer invalid',cookie,{revision:7,state})).status,401)
  assert.equal((await request('PUT',first,'',{revision:7,state})).status,200)
  assert.equal((await (await request('POST',second)).json()).state,null)
  assert.equal((await request('PUT',second,'',{revision:8,state})).status,409)
  const other={...state,clock:{...state.clock,day:14}}
  assert.equal((await request('PUT',null,cookie,{revision:0,state:other})).status,200)
  const anotherDevice=await request('POST',fixture({sid:'sess_3'}),cookie)
  assert.equal(anotherDevice.headers.has('set-cookie'),false)
  assert.equal((await anotherDevice.json()).revision,8)
  assert.deepEqual((await (await request('GET',null,cookie)).json()).state,other)
  const users=await db.query('SELECT id FROM paludarium.users')
  assert.equal(users.rows.length,2)
  assert.ok(users.rows.some(row=>row.id===rows[0].id))
})
