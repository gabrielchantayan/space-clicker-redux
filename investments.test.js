import test from 'node:test'
import assert from 'node:assert/strict'
import { economy, learn, newGame } from './game.js'
import { research } from './catalog.js'
import { investments, invest, investmentBonus, investmentCost, rareChance, researchCost } from './investments.js'

test('investment purchases respect phase and never partially charge for a level', () => {
  const s = newGame()
  const cost = investmentCost(s, 'engineering')
  Object.assign(s.stock, cost)
  assert.equal(invest(s, 'engineering'), false)
  s.phase = 1
  assert.ok(invest(s, 'engineering'))
  assert.equal(s.stock.dolans, 0)
  assert.equal(s.stock.xp, 0)
  const next = investmentCost(s, 'engineering')
  s.stock.dolans = next.dolans
  s.stock.xp = next.xp - 1
  assert.equal(invest(s, 'engineering'), false)
  assert.equal(s.stock.dolans, next.dolans)
  assert.equal(s.stock.xp, next.xp - 1)
  assert.equal(s.investments.engineering, 1)
})

test('an exploration economy can fund every investment repeatedly with diminishing returns', () => {
  const s = newGame()
  s.phase = 2
  Object.assign(s.stock, { dolans: 2e12, xp: 165e9, data: 41e12, ambition: 7e9, metal: 28e6, minerals: 336e6, ship: 16000, fuel: 28e6, dna: 1.6e6 })
  for (const id in investments) {
    const base = investmentCost(s, id)
    assert.ok(invest(s, id))
    const first = investmentBonus(s, id), next = investmentCost(s, id)
    for (const k in base) assert.ok(next[k] > base[k])
    assert.ok(invest(s, id))
    const second = investmentBonus(s, id) - first
    assert.ok(second > 0 && second < first)
  }
})

test('breakthroughs discount the actual upgrade charge, not projects, evolution or another run', () => {
  const s = newGame()
  s.phase = 2
  s.tech.trajectories = 1
  Object.assign(s.stock, investmentCost(s, 'science'))
  assert.ok(invest(s, 'science'))
  const cost = researchCost(s, 'cores')
  assert.ok(cost.data < research.cores.cost.data)
  assert.equal(cost.minerals, Math.ceil(research.cores.cost.minerals * (1 - investmentBonus(s, 'science'))))
  assert.deepEqual(researchCost(s, 'ring'), research.ring.cost)
  assert.deepEqual(researchCost(s, 'skin'), research.skin.cost)
  assert.deepEqual(researchCost(newGame(), 'cores'), research.cores.cost)
  Object.assign(s.stock, cost)
  assert.ok(learn(s, 'cores'))
  assert.equal(s.stock.data, 0)
  assert.equal(s.stock.minerals, 0)
  Object.assign(s.stock, investmentCost(s, 'science'))
  assert.ok(invest(s, 'science'))
  assert.ok(researchCost(s, 'cores').data < cost.data)
})

test('deep-space exploration improves the rare expedition roll without making it guaranteed', () => {
  const s = newGame()
  const base = rareChance(s)
  assert.equal(base, 0.2)
  s.investments.exploration = 1
  const improved = rareChance(s)
  assert.ok(improved > base)
  s.investments.exploration = 100
  assert.ok(rareChance(s) > improved && rareChance(s) < 1)
})

test('archives funded before settlement boost colony output only after settlement', () => {
  const s = newGame()
  s.phase = 2
  const before = economy(s)
  Object.assign(s.stock, investmentCost(s, 'genetics'))
  assert.ok(invest(s, 'genetics'))
  assert.deepEqual(economy(s).mult, before.mult)
  s.phase = 3
  s.worlds.garden = s.worlds.ocean = 1
  const colony = economy(s)
  s.investments.genetics = 0
  const ordinary = economy(s)
  assert.ok(colony.passive.food > ordinary.passive.food)
  assert.ok(colony.passive.water > ordinary.passive.water)
  assert.ok(colony.mult.biomass > ordinary.mult.biomass)
  assert.equal(colony.mult.data, ordinary.mult.data)
})
