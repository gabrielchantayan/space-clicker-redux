import test from 'node:test'
import assert from 'node:assert/strict'
import { resources } from './catalog.js'
import { counts } from './model.js'
import { applyGalaxy, colonize, loadGalaxy, newGalaxy, removeRoute, setRoute, survey, surveyCost, system } from './galaxy.js'

function explorer(seed) {
  const stock = counts(resources)
  Object.assign(stock, { data: 1e10, ship: 100, fuel: 1e6, minerals: 1e7 })
  return { galaxy: { ...newGalaxy(), seed }, stock, phase: 2, time: 0, events: [] }
}
function production(s) {
  const passive = counts(resources)
  const land = applyGalaxy(s, passive)
  return { ...passive, land }
}
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`)
}

test('failed surveys and early settlements spend nothing; paid discoveries survive a different run', () => {
  const s = explorer(0), cost = surveyCost(s.galaxy)
  s.stock.fuel = cost.fuel - 1
  const data = s.stock.data
  assert.equal(survey(s), false)
  assert.equal(s.stock.data, data)
  assert.equal(system(s.galaxy, 0), undefined)
  s.stock.fuel++
  assert.ok(survey(s))
  assert.equal(s.stock.fuel, 0)
  assert.equal(s.stock.data, data - cost.data)
  const first = system(s.galaxy, 0)
  const site = first.planets[0]
  Object.assign(s.stock, site.cost)
  assert.equal(colonize(s, site.id, 'mining'), false)
  s.phase = 3
  assert.ok(colonize(s, site.id, 'mining'))
  assert.equal(s.stock.minerals, 0)
  const other = explorer(0xffffffff)
  survey(other)
  assert.notDeepEqual(system(other.galaxy, 0), first)
  const restored = loadGalaxy(JSON.parse(JSON.stringify(s.galaxy)), s)
  assert.deepEqual(system(restored, 0), first)
  assert.equal(production({ ...s, galaxy: restored }).land, site.land)
})

test('reciprocal routes reserve only native output; resizing and removal release exactly the exported share', () => {
  const s = explorer(17)
  survey(s)
  survey(s)
  s.phase = 3
  const farm = system(s.galaxy, 0).planets[0].id
  const lab = system(s.galaxy, 1).planets[0].id
  colonize(s, farm, 'agriculture')
  colonize(s, lab, 'research')
  const base = production(s)
  assert.ok(setRoute(s, farm, lab, 25))
  const small = production(s)
  close(small.food, base.food * .75)
  assert.ok(small.dna > base.dna)
  assert.ok(setRoute(s, farm, lab, 75))
  assert.ok(setRoute(s, lab, farm, 50))
  const both = production(s)
  close(both.food, base.food * .25)
  close(both.data, base.data * .5)
  close(both.dna - base.dna, 3 * (small.dna - base.dna))
  assert.ok(both.biomass > base.biomass)
  const saved = loadGalaxy(s.galaxy, s)
  assert.ok(removeRoute(s, farm))
  close(production(s).dna, base.dna)
  assert.ok(removeRoute(s, lab))
  assert.deepEqual(production(s), base)
  assert.deepEqual(production({ ...s, galaxy: saved }), both)
})

test('a refit replaces both cargo and processing on live routes without awarding more land', () => {
  const s = explorer(505)
  survey(s)
  s.phase = 3
  colonize(s, 0, 'mining')
  colonize(s, 1, 'agriculture')
  setRoute(s, 0, 1, 50)
  const mining = production(s)
  assert.ok(mining.copper > 0 && mining.biomass > 0)
  assert.ok(colonize(s, 0, 'research'))
  assert.ok(colonize(s, 1, 'manufacturing'))
  const industry = production(s)
  assert.equal(industry.land, mining.land)
  assert.equal(industry.copper, 0)
  assert.equal(industry.biomass, 0)
  removeRoute(s, 0)
  const idle = production(s)
  close(industry.data, idle.data / 2)
  assert.ok(industry.ship > idle.ship)
})

test('saves cannot create uncharted colonies, circular self-deliveries or invalid freight allocations', () => {
  const s = explorer(7)
  survey(s)
  const g = { ...s.galaxy, colonies: { 0: 'research', 1: 'manufacturing' } }
  assert.throws(() => loadGalaxy(g, s))
  s.phase = 3
  for (const patch of [
    { seed: 2 ** 32 }, { surveyed: Infinity }, { surveyed: 1.5 }, { colonies: { 5: 'mining' } },
    { colonies: { '00': 'mining' } }, { colonies: { 1: 'constructor' } }, { routes: [] },
    { routes: { 0: { to: 0, share: 25 } } }, { routes: { 0: { to: 2, share: 25 } } },
    { routes: { 0: { to: 1, share: 101 } } }, { routes: { 0: { to: 1, share: 50, made: 1e12 } } },
  ]) assert.throws(() => loadGalaxy({ ...g, ...patch }, s))
})
