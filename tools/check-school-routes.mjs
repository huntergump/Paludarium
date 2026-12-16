// Design check for docs/fish-school.md. Measures empty-water routes only.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { habitat } from '../src/world/habitat.ts'
import { schoolWater } from '../src/world/fish.ts'
import { Navigation } from '../src/world/navigation.ts'
import { pipe } from '../src/world/shrimp.ts'
import { CrabPaths, crabTerrain } from '../src/world/crabPaths.ts'

const water = schoolWater(habitat(), crabTerrain(new CrabPaths()), pipe)
const small = new Navigation(water, .32, [])
const adult = new Navigation(water, .7, [])
const [history, science, survival, office] = [-48, 2, 46, -20].map(x => new Vector3(x, -2.5, 2))
const stations = [history, science, survival, office]
const lunch = [new Vector3(-.25, -2.5, 2), science, new Vector3(2.5, -2.5, 4.4)]

const desks = stations.slice(0, 3).map(centre => {
  const row = (dx, dy, dz) => [-2.4, -.8, .8, 2.4].map(x =>
    centre.clone().add(new Vector3(x + dx, dy, dz)))
  const seats = [...row(0, .65, 1.5), ...row(.24, -.64, 2.8)]
  for (const seat of seats) assert.ok(water.clear(centre, seat, .4), 'Blocked teaching lane')
  return seats
})

function distance(from, to, navigator) {
  const path = navigator.plan(from, to)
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
    referrals.push(distance(seat, office, small), distance(office, seat, small))
  }
}
for (const from of stations) for (const to of stations) {
  if (from !== to) patrols.push(distance(from, to, adult))
}
for (const [i, stop] of lunch.entries()) {
  if (stop === stations[i]) continue
  lunches.push(distance(stations[i], stop, adult), distance(stop, stations[i], adult))
}
report('Class changes', crossings)
report('Office trips', referrals)
report('Staff patrols', patrols)
report('Lunch meet-up', lunches)
