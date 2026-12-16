// Design check for docs/fish-school.md. Measures empty-water routes only.
import assert from 'node:assert/strict'
import { habitat } from '../src/world/habitat.ts'
import { desk, lectern, office, visitor, lounge } from '../src/world/schoolData.ts'
import { aisle, screen, pen } from '../src/world/campus.ts'
import { gaps, schoolWater } from '../src/world/fish.ts'
import { Navigation } from '../src/world/navigation.ts'
import { pipe } from '../src/world/shrimp.ts'
import { CrabPaths, crabTerrain } from '../src/world/crabPaths.ts'

import { arch } from '../src/world/drain.ts'
import { Outfall } from '../src/world/outfall.ts'

const paths=new CrabPaths()
const warm=new Outfall(arch(paths))
const water = schoolWater(habitat(), crabTerrain(paths), pipe,warm)
const small = new Navigation(water, .53, [], gaps)
const adult = new Navigation(water, .7, [], gaps)
const [history, science, survival] = [0,1,2].map(lectern)
const betta = new Navigation(water, .35, [], gaps)
const stations = [history, science, survival, visitor]
const lunch = lounge

const desks = stations.slice(0, 3).map((centre,room) => {
  const seats = Array.from({length:8},(_,i)=>desk(room,i))
  for (const seat of seats) assert.ok(water.clear(centre, seat, .4), 'Blocked teaching lane')
  return seats
})

const times=[]
function distance(from, to, navigator) {
  const start=performance.now()
  const path = navigator.plan(from, to)
  times.push(performance.now()-start)
  assert.ok(path, 'No route from ' + from.toArray() + ' to ' + to.toArray())
  assert.ok(path[0].equals(from) && path.at(-1).equals(to))
  let length = 0
  for (let i = 1; i < path.length; i++) {
    assert.ok(water.clear(path[i - 1], path[i], navigator.radius), 'Blocked segment')
    length += path[i - 1].distanceTo(path[i])
  }
  return length
}

function report(name, lengths) {
  console.log(name, lengths.length, 'routes, longest', Math.max(...lengths).toFixed(2))
}

const crossings = [], referrals = [], patrols = [], lunches = []
for (const group of desks) {
  for (const seat of group) {
    for (const other of desks) if (other !== group) {
      for (const next of other) crossings.push(distance(seat, next, small))
    }
    referrals.push(distance(seat, visitor, small), distance(visitor, seat, small))
  }
}
for (const from of stations) for (const to of stations) {
  if (from !== to) patrols.push(from===visitor?distance(office,to,betta):to===visitor?distance(from,office,betta):distance(from,to,adult))
}
for (const [i, stop] of lunch.entries()) {
  if (stop === stations[i]) continue
  lunches.push(distance(stations[i], stop, adult), distance(stop, stations[i], adult))
}
report('Class changes', crossings)
report('Office trips', referrals)
report('Hands-on lessons', desks.flatMap((group, room) => {
  const prop = [aisle,screen,pen][room]
  return group.flatMap(seat=>[distance(seat,prop,small),distance(prop,seat,small)])
}))
report('Staff patrols', patrols)
report('Lunch meet-up', lunches)
report('Warm pipe', [
  ...desks.flat().map(p=>distance(p,warm.entrance,small)),
  ...stations.slice(0,3).map(p=>distance(p,warm.entrance,adult)),
  distance(office,warm.entrance,betta),
])
times.sort((a,b)=>a-b)
const ms=q=>times[Math.floor(q*times.length)].toFixed(2)
console.log('Planning time (ms) · median',ms(.5),'p95',ms(.95),'p99',ms(.99))
