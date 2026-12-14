import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, automate, economy, idle, newGame } from './game.js'
import { setOrder } from './automation.js'
import { decode, encode } from './save.js'

test('scheduled bulk orders preserve both inputs, honor priority and stop at total owned', () => {
  const s = newGame()
  const a = s.automation
  Object.assign(s.stock, { scrap: 60, bottles: 60 })
  a.reserve = { scrap: 50, bottles: 55 }
  setOrder(a, 'rockets', 'bottle', 10)
  setOrder(a, 'buildings', 'shed', 2)
  advance(s, 60)
  assert.equal(s.launches, 0)
  a.enabled = true
  advance(s, 60)
  assert.equal(s.rockets.bottle, 2)
  assert.ok(s.stock.scrap >= 50 && s.stock.bottles >= 55)
  s.stock.scrap = s.stock.bottles = 200
  advance(s, 60)
  assert.equal(s.rockets.bottle, 10)
  advance(s, 600)
  assert.equal(s.rockets.bottle, 10)
  assert.equal(s.buildings.shed, 2)
  assert.equal(s.launches, 10)
})

test('ordered research unlocks a building in the same cycle without spending the hiring reserve', () => {
  const s = newGame(), a = s.automation
  Object.assign(s.stock, { dolans: 375, ambition: 100, scrap: 20 })
  a.reserve.dolans = 35
  a.hire = 3
  a.jobs.tinkerers = 3
  setOrder(a, 'tech', 'notes', 1)
  setOrder(a, 'tech', 'libraryCard', 1)
  setOrder(a, 'buildings', 'library', 1)
  const e = automate(s, economy(s))
  assert.equal(s.buildings.library, 1)
  assert.equal(s.stock.dolans, 35)
  assert.equal(s.jobs.tinkerers, 1)
  assert.ok(e.base.xp > 2)
})

test('offline cycles match live production, with the same job and order priorities', () => {
  const s = newGame(), a = s.automation
  s.stock.dolans = 60
  a.enabled = true
  a.hire = 3
  a.jobs = { scavengers: 1, collectors: 1, tinkerers: 2 }
  setOrder(a, 'rockets', 'bottle', 12)
  const text = encode(s, 1000)
  const offline = decode(text, 1000 + 960000).state
  let e = economy(s)
  for (let i = 0; i < 480; i++) e = advance(s, 2, e)
  assert.equal(offline.rockets.bottle, 12)
  assert.equal(offline.jobs.tinkerers, 1)
  assert.deepEqual(offline.jobs, s.jobs)
  for (const k in s.stock) assert.ok(Math.abs(offline.stock[k] - s.stock[k]) < 1e-7, k)
  assert.equal(e.base.xp, economy(offline).base.xp)
})

test('returning crews repeat until the ship reserve, then resume managed jobs', () => {
  const s = newGame(), a = s.automation
  s.phase = 2
  s.tech.industry = s.tech.travel = 1
  s.stock.ship = 4
  s.workers = 3
  s.jobs.tinkerers = 1
  s.jobs.scientists = 2
  a.enabled = a.repeat.moon = true
  a.reserve.ship = 2
  a.jobs.scientists = 2
  advance(s, 60)
  assert.equal(s.jobs.scientists, 0)
  assert.equal(s.jobs.tinkerers, 1)
  assert.equal(idle(s), 0)
  const next = decode(encode(s, 0), 120000).state
  assert.equal(next.trips, 2)
  assert.equal(next.stock.ship, 2)
  assert.equal(next.away.moon, 0)
  assert.equal(next.jobs.scientists, 2)
  assert.equal(idle(next), 0)
  assert.equal(next.stock.minerals, 200)
})

test('invalid automation orders cannot execute on import', () => {
  for (const order of [{ group: 'jobs', id: 'dreamers', target: 2 }, { group: 'rockets', id: 'bottle', target: -1 }, { group: 'tech', id: 'travel', target: 1 }]) {
    const s = newGame()
    s.automation.orders = [order]
    s.automation.enabled = true
    assert.throws(() => decode(encode(s, 0), 60000))
  }
})
