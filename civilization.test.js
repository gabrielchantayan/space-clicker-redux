import test from 'node:test'
import assert from 'node:assert/strict'
import { day, economy, newGame } from './game.js'
import { decode, encode } from './save.js'
import { newCivilization, loadCivilization, paths, structures, choosePath, chooseBranch, startStage, remaining, commissionStage, civilizationPrestige } from './civilization.js'

function colony() {
  const s = newGame()
  s.phase = 3
  Object.assign(s.tech, { industry: 1, travel: 1, settlement: 1 })
  return s
}

test('changing paths suspends the old branch and restores it without another payment', () => {
  const s = colony()
  Object.assign(s.stock, paths.biological.cost)
  assert.ok(choosePath(s, 'biological'))
  Object.assign(s.stock, paths.biological.branches.mutation.cost)
  assert.equal(chooseBranch(s, 'quantum'), false)
  assert.ok(chooseBranch(s, 'mutation'))
  const original = economy(s)
  assert.ok(original.passive.dna > 0)
  assert.equal(choosePath(s, 'machine'), false)
  assert.equal(economy(s).passive.dna, original.passive.dna)
  Object.assign(s.stock, paths.machine.cost)
  assert.ok(choosePath(s, 'machine'))
  assert.equal(economy(s).passive.dna, 0)
  assert.ok(economy(s).passive.ship > 0)
  s.civilization = loadCivilization(s.civilization, s)
  assert.ok(choosePath(s, 'biological'))
  assert.equal(economy(s).passive.ship, 0)
  assert.equal(economy(s).passive.dna, original.passive.dna)
  Object.assign(s.stock, paths.biological.branches.symbiosis.cost)
  assert.ok(chooseBranch(s, 'symbiosis'))
  assert.equal(economy(s).passive.dna, 0)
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
      s.time += stage.duration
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
  s.tech.elevator = 1
  const { stages } = newCivilization()
  reject({ stages: { ...stages, elevator: 0.5 } })
  reject({ stages: { ...stages, elevator: structures.elevator.stages.length + 1 } })
  reject({ stages: { ...stages, elevator: structures.elevator.stages.length }, building: { elevator: 0 } })
  reject({ stages: { ...stages, universes: 1 } })
  for (const start of [NaN, Infinity, -1, s.time + 1]) reject({ building: { elevator: start } })
  s.phase = 2
  reject({ path: 'machine', paths: { machine: { active: null, learned: [] } } })
})
