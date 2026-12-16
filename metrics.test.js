import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, assign, economy, gather, learn, newGame, resetRun } from './game.js'
import { research } from './catalog.js'
import { startStage, structures, remaining } from './civilization.js'
import { decode, encode } from './save.js'
import { researchCost } from './investments.js'

function explorer() {
  const s = newGame()
  s.phase = 2
  s.tech.industry = s.tech.travel = 1
  s.buildings.hangar = s.buildings.tanks = 25
  return s
}

test('a legacy run starts tracking at import, without inventing phase or engagement history', () => {
  const s = explorer()
  delete s.metrics
  delete s.investments
  delete s.tech.autonomy
  s.time = s.lastAction = 72000
  const { state } = decode(encode(s, 0), 600000)
  assert.equal(state.metrics.start, 72000)
  assert.equal(state.metrics.phaseAt[2], null)
  assert.equal(state.metrics.idle, 600)
  assert.equal(state.metrics.active, 0)
  assert.equal(state.metrics.fullRateSeconds, 600)
  state.lastAction = state.time
  advance(state, 90)
  assert.equal(state.metrics.active, 60)
  assert.equal(state.metrics.idle, 630)
  assert.deepEqual(decode(encode(state, 0), 0).state.metrics, state.metrics)
  state.metrics.produced.data = -1
  assert.throws(() => decode(encode(state, 0), 0))
})

test('income, consumed inputs and time full survive simultaneous production and shortages', () => {
  const s = newGame()
  s.workers = 3
  s.finds.scrap = 0
  assign(s, 'scavengers', 2)
  assign(s, 'sellers', 1)
  gather(s, economy(s), 'bottles')
  advance(s, 120)
  assert.equal(s.metrics.spent.bottles, 1)
  assert.equal(s.metrics.produced.bottles, 1)
  assert.equal(s.metrics.spent.scrap, 1)
  assert.equal(s.metrics.produced.scrap, 201)
  assert.equal(s.metrics.capped.scrap, 19.5)
  assert.equal(s.metrics.produced.dolans, 4)
  assert.equal(s.metrics.produced.copper, 8)
})

test('only the affordable portion of a gate timer counts, even across a long offline segment', () => {
  const s = explorer()
  s.tech.ring = s.tech.extraction = 1
  s.civilization.stages.ring = 1
  s.trips = 3
  s.galaxy.surveyed = 2
  Object.assign(s.stock, structures.ring.stages[1].cost)
  assert.ok(startStage(s, 'ring'))
  Object.assign(s.stock, research.settlement.cost)
  s.rockets.generation = 1
  s.stock.dna -= 20
  const duration = remaining(s, 'ring')
  const { state } = decode(encode(s, 0), (duration + 500) * 1000)
  assert.equal(state.metrics.affordableAt.settlement, 100)
  assert.equal(state.metrics.timerOnly.ring, duration - 100)
  assert.equal(learn(state, 'settlement'), false)
  assert.equal(state.metrics.phaseAt[3], null)
  s.galaxy.surveyed = 1
  advance(s, duration)
  assert.equal(s.metrics.timerOnly.ring, 0)
})

test('automation honors the discounted price and records the gate before spending it', () => {
  const s = explorer()
  s.tech.ring = s.tech.extraction = 1
  s.civilization.stages.ring = 2
  s.trips = 3
  s.galaxy.surveyed = 2
  s.investments.science = 4
  const cost = researchCost(s, 'settlement')
  Object.assign(s.stock, cost)
  s.automation.enabled = true
  s.automation.orders.push({ group: 'tech', id: 'settlement', target: 1 })
  s.automation.reserve.dna = 1
  advance(s, 60)
  assert.equal(s.phase, 2)
  delete s.automation.reserve.dna
  advance(s, 60)
  assert.equal(s.metrics.phaseAt[3], 120)
  assert.equal(s.metrics.learnedAt.settlement, 120)
  assert.equal(s.metrics.affordableAt.settlement, 0)
  assert.equal(s.metrics.lastUnlock, 120)
  assert.equal(s.metrics.spent.dna, cost.dna)
  assert.equal(s.worlds.garden, 1)
  s.tech.engineering = 1
  const next = resetRun(s)
  assert.equal(next.tech.engineering, 1)
  assert.equal(next.investments.science, 0)
  assert.equal(next.metrics.phaseAt[3], null)
})

test('night research changes only future production, including automatic upgrades during absence', () => {
  const s = explorer()
  s.tech.automation = 1
  s.rockets.bottle = 1
  Object.assign(s.stock, research.nightOps.cost)
  assert.ok(learn(s, 'nightOps'))
  advance(s, 7200)
  assert.equal(s.stock.xp, (3600 + 3600 * 0.65) * 0.25)
  Object.assign(s.stock, research.autonomy.cost)
  s.automation.enabled = true
  s.automation.orders.push({ group: 'tech', id: 'autonomy', target: 1 })
  const { state, credit } = decode(encode(s, 0), 3600000)
  assert.equal(state.tech.autonomy, 1)
  assert.equal(credit, 60 * 0.65 + 3540)
  assert.equal(state.stock.xp - s.stock.xp, credit * 0.25)
})
