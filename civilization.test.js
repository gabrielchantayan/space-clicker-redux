import test from 'node:test'
import assert from 'node:assert/strict'
import { day, economy, newGame, learn, automate, advance, idle } from './game.js'
import { investmentBonus } from './investments.js'
import { decode, encode } from './save.js'
import {
  newCivilization, loadCivilization, paths, structures, choosePath, chooseBranch, startStage, remaining,
  commissionStage, civilizationPrestige, toggleQueue, assignCrew, constructionProgress, constructionSpeed,
  expedite, sendSupplies, supplyTime, nextConstruction,
} from './civilization.js'

function colony() {
  const s = newGame()
  s.phase = 3
  Object.assign(s.tech, { industry: 1, travel: 1, settlement: 1 })
  return s
}

function ring(n = 0) {
  const s = colony()
  s.phase = 2
  s.tech.settlement = 0
  s.tech.ring = 1
  s.buildings.hangar = 25
  s.buildings.tanks = 25
  s.civilization.stages.ring = n
  Object.assign(s.stock, structures.ring.stages[n].cost)
  assert.ok(startStage(s, 'ring'))
  return s
}

test('paths require the final Ring stage and restore the old branch without another payment', () => {
  const s = colony()
  s.tech.ring = 1
  s.civilization.stages.ring = 2
  Object.assign(s.stock, paths.biological.cost)
  assert.equal(choosePath(s, 'biological'), false)
  s.civilization.stages.ring = 3
  const baseline = economy(s)
  assert.ok(choosePath(s, 'biological'))
  const biological = economy(s)
  Object.assign(s.stock, paths.biological.branches.mutation.cost)
  assert.equal(chooseBranch(s, 'quantum'), false)
  assert.ok(chooseBranch(s, 'mutation'))
  const original = economy(s)
  assert.ok(original.passive.dna > 0)
  assert.equal(choosePath(s, 'machine'), false)
  assert.equal(economy(s).passive.dna, original.passive.dna)
  Object.assign(s.stock, paths.machine.cost)
  assert.ok(choosePath(s, 'machine'))
  assert.equal(economy(s).passive.dna, baseline.passive.dna)
  assert.ok(economy(s).passive.ship > baseline.passive.ship)
  s.civilization = loadCivilization(s.civilization, s)
  assert.ok(choosePath(s, 'biological'))
  assert.equal(economy(s).passive.ship, baseline.passive.ship)
  assert.equal(economy(s).passive.dna, original.passive.dna)
  Object.assign(s.stock, paths.biological.branches.symbiosis.cost)
  assert.ok(chooseBranch(s, 'symbiosis'))
  assert.equal(economy(s).passive.dna, biological.passive.dna)
  assert.ok(chooseBranch(s, 'mutation'))
  assert.equal(economy(s).passive.dna, original.passive.dna)
})

test('a build started at time zero finishes offline but only pays out after commissioning', () => {
  const s = newGame()
  s.phase = 1
  s.tech.industry = 1
  s.buildings.tanks = 25
  const stage = structures.elevator.stages[0]
  for (const k in stage.cost) s.stock[k] = 2 * stage.cost[k]
  assert.equal(startStage(s, 'elevator'), false)
  s.tech.elevator = 1
  assert.ok(startStage(s, 'elevator'))
  assert.equal(startStage(s, 'elevator'), false)
  for (const k in stage.cost) assert.equal(s.stock[k], stage.cost[k])
  assert.equal(commissionStage(s, 'elevator'), false)
  const { state } = decode(encode(s, 0), (stage.duration + 60) * 1000)
  assert.equal(remaining(state, 'elevator'), 0)
  assert.equal(state.stock.metal, stage.cost.metal)
  assert.ok(commissionStage(state, 'elevator'))
  assert.ok(economy(state).passive.metal > 0)
  assert.equal(commissionStage(state, 'elevator'), false)
})

test('manual and automated swarm builds need matching routes; freight time locks at groundbreaking', () => {
  const s = colony()
  s.galaxy.surveyed = 1
  s.galaxy.colonies = { 0: 'mining', 1: 'agriculture', 2: 'research' }
  s.galaxy.routes = { 0: { to: 1, share: 50 }, 1: { to: 0, share: 25 } }
  s.buildings.hangar = 100
  Object.assign(s.stock, { minerals: 1e8, ship: 500, dna: 5e7 })
  s.automation.orders.push({ group: 'tech', id: 'swarm', target: 1 })
  assert.equal(learn(s, 'swarm'), false)
  automate(s, economy(s))
  assert.equal(s.stock.ship, 500)
  s.galaxy.routes[1].to = 2
  automate(s, economy(s))
  assert.equal(s.tech.swarm, 1)
  const stage = structures.sphere.stages[0]
  Object.assign(s.stock, stage.cost)
  assert.ok(startStage(s, 'sphere'))
  s.galaxy.routes = {}
  const { state } = decode(encode(s, 0), stage.duration * 800)
  assert.ok(commissionStage(state, 'sphere'))
})

test('old saves keep their promised construction deadlines', () => {
  const s = colony()
  s.tech.elevator = 1
  s.civilization.building.elevator = 0
  const restored = decode(encode(s, 0), 29000).state
  assert.equal(remaining(restored, 'elevator'), 1)
  assert.ok(commissionStage(decode(encode(restored, 29000), 30000).state, 'elevator'))
})

test('an existing discounted build retains its deadline and never opts into automatic spending', () => {
  const s = colony()
  s.tech.elevator = 1
  s.civilization.building.elevator = { start: 0, duration: 240 }
  delete s.civilization.queue
  const restored = decode(encode(s, 0), 239000).state
  assert.equal(remaining(restored, 'elevator'), 1)
  advance(restored, day)
  assert.equal(restored.civilization.stages.elevator, 0)
  assert.ok(commissionStage(restored, 'elevator'))
})

test('migration credits elapsed work with the original freight discount and commissions overdue queues immediately', () => {
  const s = ring(2)
  s.time = 3600.75
  s.civilization.building.ring = { start: 0.25, duration: 12 * 3600 * 0.8 }
  delete s.civilization.crew
  const restored = decode(encode(s, 0), 0).state
  assert.equal(remaining(restored, 'ring'), 3 * 3600 * 0.8 - 3600.5)
  assert.equal(remaining(decode(encode(restored, 0), 0).state, 'ring'), remaining(restored, 'ring'))
  s.time = 7.5 * 3600
  s.civilization.queue.ring = true
  const ready = decode(encode(s, 0), 0).state
  assert.equal(ready.civilization.stages.ring, 3)
  assert.equal(ready.metrics.stages.ring, ready.time)
  assert.equal(nextConstruction(ready), Infinity)
})

test('crew and engineering change only future work, even across a fractional offline deadline', () => {
  const s = ring()
  s.workers = 3
  s.jobs.scavengers = 1
  advance(s, 100.125)
  const progress = constructionProgress(s, 'ring')
  assert.ok(assignCrew(s, Infinity))
  assert.equal(idle(s), 0)
  assert.equal(s.civilization.crew, 2)
  assert.equal(assignCrew(s, 1), false)
  s.tech.engineering = 1
  s.prestige = 2
  s.investments.engineering = 3
  const left = remaining(s, 'ring')
  assert.ok(left < (3600 - s.time) / 1.2)
  assert.equal(constructionProgress(s, 'ring'), progress)
  assert.equal(nextConstruction(s), s.time + left)
  const restored = decode(encode(s, 0), 100250).state
  assert.equal(idle(restored), 0)
  const stats = restored.metrics.acceleration
  assert.ok(stats.crewSeconds > 0 && stats.bonusSeconds > 0)
  assert.ok(Math.abs(stats.crewSeconds + stats.bonusSeconds - (constructionSpeed(s) - 1) * 100.25) < 1e-8)
  const credited = constructionProgress(restored, 'ring')
  assert.ok(assignCrew(restored, -Infinity))
  assert.equal(idle(restored), 2)
  assert.equal(constructionProgress(restored, 'ring'), credited)
  advance(restored, remaining(restored, 'ring'))
  assert.equal(remaining(restored, 'ring'), 0)
  assert.equal(nextConstruction(restored), Infinity)
  const counted = stats.bonusSeconds
  advance(restored, 600)
  assert.equal(stats.bonusSeconds, counted)
  assert.ok(commissionStage(restored, 'ring'))
})

test('expediting and supply expeditions spend once each and deliver on the saved flight schedule', () => {
  const s = ring()
  advance(s, 0.375)
  const { rush, supply } = structures.ring
  for (const [key, value] of Object.entries({ ...rush, ...supply })) s.stock[key] = value * 2
  const before = remaining(s, 'ring')
  assert.ok(expedite(s, 'ring'))
  assert.equal(expedite(s, 'ring'), false)
  assert.equal(remaining(s, 'ring'), before - 900)
  const travel = supplyTime(s)
  assert.ok(sendSupplies(s, 'ring'))
  assert.equal(sendSupplies(s, 'ring'), false)
  for (const [key, value] of Object.entries({ ...rush, ...supply })) assert.equal(s.stock[key], value)
  assert.equal(remaining(s, 'ring'), before - 900 - 540)
  assert.equal(nextConstruction(s), s.time + travel)
  s.tech.trajectories = 1
  const restored = decode(encode(s, 0), (travel - 0.5) * 1000).state
  const stats = restored.metrics.acceleration
  assert.equal(stats.rushes, 1)
  assert.equal(stats.rushSeconds, 900)
  assert.equal(stats.supplies, 1)
  assert.equal(stats.supplySeconds, 0)
  advance(restored, 0.5)
  assert.equal(stats.supplySeconds, 540)
  assert.equal(sendSupplies(restored, 'ring'), false)
  assert.equal(remaining(restored, 'ring'), before - 900 - 540 - travel)
  advance(restored, remaining(restored, 'ring'))
  assert.ok(commissionStage(restored, 'ring'))
})

test('a speedup that overtakes a flight cannot credit the next queued stage', () => {
  const s = ring()
  advance(s, remaining(s, 'ring') - 650)
  Object.assign(s.stock, structures.ring.supply, structures.ring.stages[1].cost)
  assert.ok(sendSupplies(s, 'ring'))
  assert.ok(toggleQueue(s, 'ring'))
  s.tech.engineering = 1
  advance(s, 660)
  assert.equal(s.civilization.stages.ring, 1)
  assert.equal(s.metrics.acceleration.supplySeconds, 0)
  assert.ok(Math.abs(s.civilization.building.ring.work - (660 * 1.2 - 650)) < 1e-7)
})

test('matched routes opened after settlement accelerate only unfinished habitat work', () => {
  const s = ring(2)
  advance(s, 1800)
  const left = remaining(s, 'ring')
  s.phase = 3
  s.tech.settlement = 1
  s.galaxy.surveyed = 1
  s.galaxy.colonies = { 0: 'mining', 1: 'agriculture' }
  s.galaxy.routes = { 0: { to: 1, share: 50 } }
  assert.ok(Math.abs(remaining(s, 'ring') - left * 0.9) < 1e-8)
  advance(s, 900)
  s.galaxy.routes = {}
  assert.equal(remaining(s, 'ring'), left - 1000)
})

test('Industry rushes need no Exotics and infrastructure increases only megastructure base output', () => {
  const s = newGame()
  s.phase = 1
  s.tech.industry = s.tech.elevator = 1
  const item = structures.elevator
  Object.assign(s.stock, item.stages[0].cost)
  assert.ok(startStage(s, 'elevator'))
  Object.assign(s.stock, item.rush)
  assert.ok(expedite(s, 'elevator'))
  assert.equal(sendSupplies(s, 'elevator'), false)
  advance(s, remaining(s, 'elevator'))
  assert.ok(commissionStage(s, 'elevator'))
  s.rockets.moon = 1
  const before = economy(s)
  s.investments.infrastructure = 1
  const after = economy(s)
  const extra = item.stages[0].output.metal * investmentBonus(s, 'infrastructure') * before.mult.metal
  assert.ok(Math.abs(after.passive.metal - before.passive.metal - extra) < 1e-8)
  assert.equal(after.mult.metal, before.mult.metal)
})

test('a queue can commission multiple stages offline, honor reserves, then stop spending when unchecked', () => {
  const s = colony()
  assert.equal(toggleQueue(s, 'engine'), false)
  s.tech.elevator = 1
  s.buildings.tanks = 25
  Object.assign(s.stock, { metal: 1e6, fuel: 8e5, data: 5e8, dolans: 5e9 })
  s.automation.reserve.dolans = 1
  assert.ok(toggleQueue(s, 'elevator'))
  const restored = decode(encode(s, 0), 5 * 3600000).state
  assert.equal(restored.civilization.stages.elevator, 2)
  assert.equal(restored.stock.dolans, 5e9)
  assert.ok(restored.stock.data > 0)
  assert.ok(toggleQueue(restored, 'elevator'))
  restored.automation.reserve = {}
  advance(restored, day)
  assert.equal(remaining(restored, 'elevator'), null)
  assert.ok(toggleQueue(restored, 'elevator'))
  advance(restored, day)
  assert.equal(restored.civilization.stages.elevator, 3)
  assert.equal(restored.stock.dolans, 0)
  assert.deepEqual(restored.civilization.queue, {})
})

test('all stages fit attainable depots and a day of mature production without any specialization', () => {
  const s = colony()
  Object.assign(s.tech, { elevator: 1, ring: 1, swarm: 1, beyond: 1, automation: 1, subsidies: 1, modular: 1, comms: 1, compression: 1, hive: 1, sequencing: 1, cultures: 1 })
  Object.assign(s.buildings, { tanks: 25, hangar: 130, vault: 50, dock: 25, bioreactor: 25 })
  Object.assign(s.rockets, { reusable: 10, apollo: 10, neumann: 25, living: 25 })
  let prestige = 0
  for (const [id, item] of Object.entries(structures)) {
    for (const stage of item.stages) {
      const e = economy(s)
      for (const [key, price] of Object.entries(stage.cost)) {
        assert.ok(price <= e.cap[key], `${stage.name}: ${key} exceeds storage`)
        assert.ok(price <= e.passive[key] * day, `${stage.name}: ${key} takes over a day`)
        s.stock[key] = price
      }
      assert.ok(startStage(s, id), stage.name)
      advance(s, remaining(s, id))
      assert.equal(civilizationPrestige(s), prestige)
      assert.ok(commissionStage(s, id))
    }
    prestige += item.prestige || 0
    assert.equal(civilizationPrestige(s), prestige)
    assert.equal(startStage(s, id), false)
  }
  assert.ok(prestige > 0)
  assert.deepEqual(loadCivilization(s.civilization, s), s.civilization)
})

test('save loading rejects forged path ownership, stage dependencies and construction timestamps', () => {
  const s = colony()
  const reject = patch => assert.throws(() => loadCivilization({ ...newCivilization(), ...patch }, s))
  reject({ path: 'constructor', paths: { constructor: { active: null, learned: [] } } })
  reject({ path: 'machine', paths: { machine: { active: 'quantum', learned: ['replication'] } } })
  reject({ path: 'machine', paths: { machine: { active: 'mutation', learned: ['mutation'] } } })
  reject({ building: { elevator: 0 } })
  reject({ queue: { engine: true } })
  reject({ queue: { ['__proto__']: true } })
  s.tech.elevator = 1
  const { stages } = newCivilization()
  reject({ stages: { ...stages, elevator: 0.5 } })
  reject({ stages: { ...stages, elevator: structures.elevator.stages.length + 1 } })
  reject({ stages: { ...stages, elevator: structures.elevator.stages.length }, building: { elevator: 0 } })
  reject({ stages: { ...stages, universes: 1 } })
  for (const start of [NaN, Infinity, -1, s.time + 1]) reject({ building: { elevator: start } })
  for (const crew of [-1, 0.5, 1]) reject({ crew })
  Object.assign(s.stock, structures.elevator.stages[0].cost)
  assert.ok(startStage(s, 'elevator'))
  const build = s.civilization.building.elevator
  for (const patch of [{ work: -1 }, { work: build.duration + 1 }, { arrival: 99999 }, { supplied: true }, { rushed: true }]) {
    reject({ building: { elevator: { ...build, ...patch } } })
  }
  s.phase = 2
  reject({ path: 'machine', paths: { machine: { active: null, learned: [] } } })
})
