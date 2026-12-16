import test from 'node:test'
import assert from 'node:assert/strict'
import { achievements, advance, assign, buy, day, depart, economy, flow, gather, idle, learn, newGame, productionGain, productionUnits, promote, quote, recruit, recycle, resetRun, salvageLimit, settle, storageNeeded, trade } from './game.js'
import { decode, encode } from './save.js'
import { buildings, markets, offers, research, rockets } from './catalog.js'
import { colonize, setRoute, survey } from './galaxy.js'
import { assignCrew, commissionStage, remaining, startStage, structures } from './civilization.js'

function clicks(s, key, n) {
  const e = economy(s)
  for (let i = 0; i < n; i++) gather(s, e, key)
}

test('backyard purchases persist, produce multiple currencies, and make clicks stronger', () => {
  const s = newGame()
  clicks(s, 'ambition', 10)
  assert.equal(buy(s, economy(s), 'rockets', 'sling', 1), true)
  assert.equal(s.stock.ambition, 0)
  clicks(s, 'scrap', 3)
  clicks(s, 'bottles', 2)
  assert.equal(buy(s, economy(s), 'rockets', 'bottle', 1), true)
  advance(s, 40)
  assert.equal(s.stock.dolans, 6)
  assert.equal(s.stock.xp, 10)
  assert.equal(s.stock.ambition, 8)
  assert.ok(promote(s))
  assert.equal(gather(s, economy(s), 'dolans'), 3.015)
  assert.equal(s.rockets.bottle, 1)
  assert.equal(gather(s, economy(s), 'oil'), 0)
})

test('bulk purchase respects every input, milestone scaling, affordability and tied costs', () => {
  const s = newGame()
  s.stock.ambition = 10
  assert.equal(quote(s, economy(s), 'rockets', 'sling', Infinity).n, 1)
  s.stock.ambition = 204
  assert.ok(buy(s, economy(s), 'rockets', 'sling', Infinity))
  assert.equal(s.rockets.sling, 10)
  assert.equal(economy(s).base.ambition, 4)
  assert.equal(buy(s, economy(s), 'rockets', 'sling', 1), false)
  s.stock.scrap = 200
  s.stock.dolans = 500
  s.stock.bottles = 2
  assert.ok(buy(s, economy(s), 'rockets', 'bottle', Infinity))
  assert.equal(s.stock.bottles, 0)
  assert.equal(s.stock.scrap, 197)
})

test('new research in an older save unlocks production without bypassing click and salvage limits', () => {
  const old = newGame()
  delete old.tech.junkDealers
  delete old.tech.magnet
  delete old.buildings.scrapyard
  Object.assign(old.stock, { dolans: 20000, xp: 500, copper: 20, circuits: 25, scrap: 50 })
  const { state: s } = decode(encode(old, 0), 0)
  assert.equal(learn(s, 'junkDealers'), false)
  assert.equal(buy(s, economy(s), 'buildings', 'scrapyard', 1), false)
  assert.ok(learn(s, 'magnet'))
  assert.equal(gather(s, economy(s), 'scrap'), 2)
  s.stock.bottles = 199
  assert.equal(gather(s, economy(s), 'bottles'), 1)
  assert.ok(learn(s, 'junkDealers'))
  assert.ok(buy(s, economy(s), 'buildings', 'scrapyard', 1))
  advance(s, 10)
  assert.equal(s.stock.scrap, 10)
  assert.ok(learn(s, 'recycling'))
  assert.ok(learn(s, 'sorting'))
  s.stock.bottles = 64
  const e = economy(s)
  assert.equal(salvageLimit(s, e, 'bottles'), 2)
  assert.equal(recycle(s, e, 'bottles', 3), false)
  assert.ok(recycle(s, e, 'bottles', 2))
  assert.equal(s.stock.bottles, 0)
})

test('Catalytic Cracking conserves oil when the fuel tank fills offline', () => {
  const s = newGame()
  s.phase = 1
  s.tech.industry = 1
  s.buildings.tanks = 1
  s.workers = 1
  Object.assign(s.stock, { oil: 5000, metal: 500, data: 12000, fuel: 11480 })
  assert.ok(learn(s, 'derricks'))
  assert.ok(learn(s, 'cracking'))
  assert.ok(assign(s, 'refiners', 1))
  const { state } = decode(encode(s, 0), 60000)
  assert.equal(state.stock.oil, 230)
  assert.equal(state.stock.fuel, 11500)
})

test('gravity assists apply to the next launch, while sample upgrades apply on return', () => {
  const s = newGame()
  s.phase = 2
  s.tech.industry = s.tech.travel = 1
  s.buildings.tanks = 2
  s.workers = 2
  Object.assign(s.stock, { ship: 2, fuel: 15000, minerals: 1275, dna: 10, data: 3e7 })
  assert.ok(depart(s, 'moon'))
  for (const id of ['trajectories', 'cores', 'sterile']) assert.ok(learn(s, id))
  advance(s, 48)
  assert.equal(idle(s), 0)
  advance(s, 12)
  assert.equal(s.stock.minerals, 150)
  assert.ok([4, 20].includes(s.stock.dna))
  assert.ok(depart(s, 'moon'))
  const { state } = decode(encode(s, 0), 48000)
  assert.equal(state.trips, 2)
  assert.equal(state.stock.minerals, 300)
})

test('a full 93-shed save can expand storage past 100 with single and Max purchases', () => {
  const s = newGame()
  s.buildings.shed = 93
  s.stock.scrap = 372200
  s.stock.dolans = 24.12e9
  const { state } = decode(encode(s, 5000), 5000)
  const before = economy(state)
  assert.equal(state.stock.scrap, before.cap.scrap)
  assert.ok(buy(state, before, 'buildings', 'shed', 1))
  assert.ok(buy(state, economy(state), 'buildings', 'shed', Infinity))
  assert.ok(state.buildings.shed > 100)
  const after = economy(state)
  for (const key of ['scrap', 'bottles', 'copper', 'circuits']) {
    assert.ok(after.cap[key] > before.cap[key])
  }
  assert.ok(gather(state, after, 'scrap') > 0)
})

test('storage hints recommend the minimum expansion across multi-resource costs and milestones', () => {
  const s = newGame()
  s.phase = 3
  s.stock.data = s.stock.dolans = 1e12
  for (const cost of [research.travel.cost, research.elevator.cost, research.settlement.cost, research.swarm.cost]) {
    const { id, count } = storageNeeded(s, economy(s), cost)
    if (count > 1) assert.ok(buy(s, economy(s), 'buildings', id, count - 1))
    assert.ok(Object.entries(cost).some(([k, v]) => economy(s).cap[k] < v))
    assert.ok(buy(s, economy(s), 'buildings', id, 1))
    const e = economy(s)
    for (const k in cost) assert.ok(e.cap[k] >= cost[k], k)
    assert.equal(storageNeeded(s, e, cost), undefined)
  }
})

test('storage buildings can keep expanding from full stockpiles even past 100 owned', () => {
  for (const [id, b] of Object.entries(buildings)) {
    if (!b.storage) continue
    const s = newGame()
    s.phase = b.phase
    s.stock.dolans = s.stock.data = 1e25
    for (let i = 0; i <= 110; i++) {
      let e = economy(s)
      const { cost } = quote(s, e, 'buildings', id, 1)
      const need = storageNeeded(s, e, cost)
      if (need) {
        assert.notEqual(need.id, id, `${b.name} needs its own capacity to expand`)
        assert.ok(buy(s, e, 'buildings', need.id, need.count))
        e = economy(s)
      }
      for (const k in cost) if (isFinite(e.cap[k])) s.stock[k] = e.cap[k]
      assert.ok(buy(s, e, 'buildings', id, 1), `${b.name} blocked at ${i}`)
    }
  }
})

test('an older save can staff Tinkerers, unlock a Library and earn boosted Experience offline', () => {
  const old = newGame()
  old.workers = 2
  old.jobs.dreamers = 1
  old.stock.dolans = 10000
  old.stock.ambition = 3000
  old.stock.scrap = 200
  delete old.jobs.tinkerers
  delete old.buildings.library
  delete old.tech.libraryCard
  delete old.tech.studyGroup
  const { state: s } = decode(encode(old, 0), 0)
  assert.equal(idle(s), 1)
  assert.ok(assign(s, 'tinkerers', 1))
  advance(s, 40)
  assert.equal(s.stock.xp, 10)
  assert.ok(!buy(s, economy(s), 'buildings', 'library', 1))
  assert.ok(learn(s, 'notes'))
  assert.ok(learn(s, 'libraryCard'))
  assert.ok(buy(s, economy(s), 'buildings', 'library', 1))
  const before = flow(s, economy(s)).rate.xp
  assert.ok(before > 2)
  assert.ok(learn(s, 'studyGroup'))
  const { state } = decode(encode(s, 0), 60000)
  assert.ok(Math.abs(state.stock.xp - (10 + 60 * before * 2)) < 1e-8)
  assert.ok(learn(state, 'algebra'))
})

test('salvage frees full buffers and never spends materials beyond component capacity', () => {
  const s = newGame()
  const e = economy(s)
  for (const [key, part] of [['scrap', 'copper'], ['bottles', 'circuits']]) {
    s.stock[key] = e.cap[key]
    s.stock[part] = e.cap[part] - 1
    assert.equal(salvageLimit(s, e, key), 1)
    assert.ok(!recycle(s, e, key, 2))
    assert.equal(s.stock[key], e.cap[key])
    assert.ok(recycle(s, e, key, 1))
    assert.equal(s.stock[part], e.cap[part])
    assert.equal(salvageLimit(s, e, key), 0)
    assert.ok(gather(s, e, key) > 0)
  }
})

test('Workshop Max respects both components, phase unlocks and purchased levels', () => {
  const s = newGame()
  s.buildings.shed = 1
  s.stock.copper = 140
  s.stock.circuits = 80
  assert.ok(!buy(s, economy(s), 'workshop', 'relays', 1))
  s.phase = 1
  s.workers = 1
  assign(s, 'scientists', 1)
  assert.ok(buy(s, economy(s), 'workshop', 'relays', Infinity))
  assert.equal(s.stock.copper, 120)
  assert.equal(s.stock.circuits, 0)
  assert.equal(flow(s, economy(s)).rate.data, 2.1)
  assert.ok(!buy(s, economy(s), 'workshop', 'relays', 1))
  assert.equal(s.stock.copper, 120)
})

test('old saves can boost both worker and rocket XP and keep the gain offline', () => {
  const old = newGame()
  delete old.workshop
  old.stock.circuits = 50
  old.rockets.bottle = 10
  old.tech.notes = 1
  old.workers = old.jobs.tinkerers = 1
  const { state: s } = decode(encode(old, 0), 0)
  const rate = flow(s, economy(s)).rate.xp
  assert.ok(buy(s, economy(s), 'workshop', 'logger', Infinity))
  assert.equal(s.stock.circuits, 5)
  const { state } = decode(encode(s, 0), 60000)
  assert.ok(Math.abs(state.stock.xp - rate * 1.2 * 60) < 1e-8)
})

test('idle production slows after the active window, caps at two weeks and retains rare finds', () => {
  const s = newGame()
  s.rockets.bottle = 1
  s.workers = 1
  assign(s, 'scavengers', 1)
  const saved = encode(s, 5000)
  for (const hours of [0, 1, 8, 24, 72, 336, 400]) {
    const { state, elapsed } = decode(saved, 5000 + hours * 3600000)
    assert.equal(elapsed, Math.min(14 * day, hours * 3600))
    const credit = Math.min(3600, elapsed) + Math.max(0, elapsed - 3600) * 0.35
    assert.equal(state.stock.xp, credit * 0.25)
    assert.equal(state.stock.dolans, credit * 0.15)
    assert.equal(state.stock.scrap, hours ? 200 : 0)
    assert.equal(state.stock.copper, hours ? 8 : 0)
  }
  assert.throws(() => decode(saved.replace('"version":1', '"version":7')))
  assert.throws(() => decode(JSON.stringify({ ...s, workers: -1 })))
})

test('leaving a tab running and reopening a save share one night shift, without slowing flights', () => {
  const s = newGame()
  s.phase = 2
  s.tech.industry = s.tech.travel = 1
  s.buildings.garage = 4
  s.workers = 20
  s.stock.ship = 10
  s.rockets.bottle = 1
  assert.ok(depart(s, 'europa'))
  const live = structuredClone(s)
  for (let i = 0; i < 8 * 60; i++) advance(live, 60)
  const halfway = decode(encode(s, 0), 4 * 3600000).state
  assert.equal(halfway.trips, 1)
  const resumed = decode(encode(halfway, 4 * 3600000), 8 * 3600000).state
  assert.equal(resumed.stock.xp, live.stock.xp)
  assert.equal(resumed.stock.xp, (3600 + 7 * 3600 * 0.35) * 0.25)
  assert.equal(idle(resumed), 20)
  const before = resumed.stock.xp
  resumed.lastAction = resumed.time
  advance(resumed, 60)
  assert.equal(resumed.stock.xp - before, 15)
})

test('old saves enter the night shift from the save time and cannot import a future action', () => {
  const s = newGame()
  s.time = day
  s.rockets.bottle = 1
  delete s.lastAction
  delete s.frontier
  const restored = decode(encode(s, 0), 60000).state
  assert.equal(restored.stock.xp, 15)
  assert.throws(() => decode(encode({ ...s, lastAction: day + 1 }, 0), 0))
})

test('workers stop at shortages, resume from supply and do not consume inputs at full storage', () => {
  const s = newGame()
  s.stock.dolans = 60
  assert.equal(recruit(s, economy(s), 3), true)
  assert.equal(recruit(s, economy(s), 1), false)
  assign(s, 'sellers', Infinity)
  s.stock.scrap = 9
  s.stock.bottles = 12
  advance(s, 30)
  assert.equal(s.stock.dolans, 36)
  assert.equal(s.stock.bottles, 3)
  assert.equal(s.workers, 3)
  assign(s, 'sellers', -2)
  assign(s, 'scavengers', 1)
  assign(s, 'collectors', 1)
  advance(s, 100)
  assert.equal(s.stock.dolans, 436)
  assert.equal(s.stock.bottles, 3)
  assert.equal(idle(s), 0)
  s.phase = 1
  assign(s, 'sellers', -Infinity)
  assign(s, 'refiners', 1)
  s.stock.fuel = 1495
  s.stock.oil = 100
  advance(s, 30)
  assert.equal(s.stock.oil, 90)
  assert.equal(s.stock.fuel, 1500)
  assert.equal(flow(s, economy(s)).activity.refiners, 0)
})

test('a supplied crew amplifies its fleet, not itself, and loses the bonus on starvation', () => {
  const s = newGame()
  s.rockets.pvc = 10
  s.workers = 25
  s.stock.scrap = s.stock.bottles = 25
  const passive = flow(s, economy(s)).rate.dolans
  assign(s, 'sellers', 25)
  const staffed = flow(s, economy(s)).rate.dolans
  assert.equal(staffed, passive * 1.5 + 25 * 4)
  advance(s, 10)
  assert.equal(s.stock.dolans, staffed + passive * 9)
  assign(s, 'sellers', -25)
  assign(s, 'dreamers', 25)
  assert.equal(flow(s, economy(s)).rate.dolans, passive)
})

test('a bulk preview includes the whole fleet crossing milestones and the working crew', () => {
  const s = newGame()
  s.rockets.pvc = 9
  s.workers = 5
  assign(s, 'scavengers', 1)
  assign(s, 'collectors', 1)
  assign(s, 'sellers', 3)
  s.tech.algebra = 1
  s.buildings.shed = 20
  s.stock.scrap = s.stock.xp = 10000
  const e = economy(s), before = flow(s, e)
  assert.equal(before.activity.sellers, 1)
  const { n } = quote(s, e, 'rockets', 'pvc', Infinity)
  assert.ok(9 + n >= 25)
  const units = productionUnits(9 + n) - productionUnits(9)
  const gain = productionGain(e, before, 'dolans', rockets.pvc.output.dolans * units)
  assert.ok(buy(s, e, 'rockets', 'pvc', Infinity))
  const after = flow(s, economy(s))
  assert.ok(Math.abs(after.rate.dolans - before.rate.dolans - gain) < 1e-8)
})

test('an empty buffer that is being replenished is not necessarily the crew bottleneck', () => {
  const s = newGame()
  s.workers = 5
  assign(s, 'scavengers', 2)
  assign(s, 'collectors', 1)
  assign(s, 'sellers', 2)
  const f = flow(s, economy(s))
  assert.equal(f.activity.sellers, 1)
  assert.equal(f.shortages.sellers, 'bottles')
  advance(s, 10)
  assert.equal(s.stock.scrap, 10)
  assert.equal(s.stock.bottles, 0)
})

test('one asteroid belt trip can bootstrap a mining fleet without more expeditions', () => {
  const s = newGame()
  s.phase = 2
  s.workers = 5
  s.stock.ship = 3
  s.stock.data = 3e7
  assert.ok(depart(s, 'belt'))
  advance(s, 300)
  assert.ok(buy(s, economy(s), 'rockets', 'harvester', 10))
  const remaining = s.stock.minerals
  advance(s, 300)
  assert.ok(s.stock.minerals - remaining >= rockets.cruiser.cost.minerals)
})

test('scientists still increase data from late probes while prospectors boost exotics', () => {
  const s = newGame()
  s.phase = 2
  s.workers = 50
  s.rockets.neumann = 10
  const solo = flow(s, economy(s)).rate
  assign(s, 'scientists', 25)
  const research = flow(s, economy(s)).rate
  assert.ok(research.data >= solo.data * 1.5)
  assert.equal(research.minerals, solo.minerals)
  assign(s, 'analysts', 25)
  const mining = flow(s, economy(s)).rate
  assert.equal(mining.data, research.data)
  assert.ok(mining.minerals >= solo.minerals * 1.5)
})

test('trader accepts a single exchange and expires without spending', () => {
  const s = newGame()
  advance(s, 120)
  const offer = offers[s.trade]
  Object.assign(s.stock, offer.cost)
  assert.ok(trade(s, economy(s)))
  assert.equal(trade(s, economy(s)), false)
  for (const id in offer.reward) assert.equal(s.stock[id], offer.reward[id])
  advance(s, 300)
  assert.ok(s.trade >= 0)
  advance(s, 120)
  assert.equal(s.trade, -1)
})

test('phase gates, returning crew, shared land and optional prestige survive save boundaries', () => {
  const s = newGame()
  Object.assign(s.stock, { dolans: 1e12, xp: 1e7, ambition: 1e7 })
  assert.equal(learn(s, 'industry'), false)
  for (const key of ['algebra', 'geometry', 'better', 'calculus', 'industry']) assert.ok(learn(s, key), key)
  assert.ok(buy(s, economy(s), 'buildings', 'tanks', 10))
  Object.assign(s.stock, { data: 1e12, metal: 2e5, fuel: 2e5 })
  assert.ok(learn(s, 'comms'))
  assert.equal(learn(s, 'travel'), false)
  assert.ok(buy(s, economy(s), 'rockets', 'apollo', 1))
  assert.ok(buy(s, economy(s), 'rockets', 'boogaloo', 1))
  assert.ok(buy(s, economy(s), 'rockets', 'freighter', 3))
  assert.equal(learn(s, 'travel'), false)
  s.tech.elevator = 1
  s.civilization.stages.elevator = 3
  assert.ok(learn(s, 'travel'))
  assert.equal(s.phase, 2)
  assert.ok(recruit(s, economy(s), 3))
  assert.ok(depart(s, 'moon'))
  assert.equal(idle(s), 1)
  assert.equal(depart(s, 'moon'), false)
  const { state } = decode(encode(s, 0), 61000)
  assert.equal(idle(state), 3)
  assert.equal(state.stock.minerals, 100)
  assert.equal(state.stock.ship, 2)
  assert.ok(state.stock.dna >= 2)
  assert.ok(buy(state, economy(state), 'buildings', 'hangar', 10))
  Object.assign(state.stock, { minerals: 2e7, dna: 1e5, ship: 20 })
  assert.ok(learn(state, 'extraction'))
  assert.equal(learn(state, 'settlement'), false)
  for (let i = 0; i < 2; i++) {
    assert.ok(depart(state, 'moon'))
    advance(state, 60)
    assert.ok(survey(state))
  }
  assert.equal(learn(state, 'settlement'), false)
  state.tech.ring = 1
  state.civilization.stages.ring = 1
  assert.equal(learn(state, 'settlement'), false)
  state.civilization.stages.ring = 2
  assert.ok(learn(state, 'settlement'))
  assert.equal(learn(state, 'skin'), false)
  state.civilization.stages.ring = 3
  assert.equal(economy(state).land, 125)
  assert.ok(settle(state, 'desert'))
  assert.ok(buy(state, economy(state), 'buildings', 'habitat', 1))
  assert.equal(economy(state).land, 163)
  assert.equal(buy(state, economy(state), 'buildings', 'farm', 200), false)
  assert.equal(learn(state, 'radiation'), false)
  assert.ok(buy(state, economy(state), 'buildings', 'pump', 1))
  assert.ok(assign(state, 'biologists', 1))
  advance(state, 100)
  assert.equal(state.stock.biomass, 100)
  assert.ok(learn(state, 'radiation'))
  assert.equal(economy(state).land, 327)
  assert.ok(buy(state, economy(state), 'rockets', 'sling', 1))
  assert.equal(decode(encode(state, 0), 0).state.phase, 3)
  const next = resetRun(state)
  assert.equal(next.phase, 0)
  assert.equal(next.rockets.sling, 0)
  assert.equal(gather(next, economy(next), 'ambition'), 2)
})

test('ownership rewards start at each exact threshold, add to the same resource and survive prestige once', () => {
  const s = newGame()
  for (const [n, percent] of [
    [24, 0], [25, 2], [49, 2], [50, 5], [99, 5], [100, 10],
    [249, 10], [250, 16], [499, 16], [500, 24], [999, 24], [1000, 34],
  ]) {
    s.rockets.sling = n
    achievements(s)
    const e = economy(s)
    assert.equal(e.passive.ambition, productionUnits(n) * 0.2 * (1 + percent / 100))
  }
  s.buildings.telescope = 50
  s.phase = 3
  achievements(s)
  const next = resetRun(s)
  const restored = decode(encode(next, 0), 0).state
  assert.equal(gather(restored, economy(restored), 'ambition'), 2 * (1 + 39 / 100))
  restored.rockets.sling = 1000
  restored.buildings.telescope = 50
  achievements(restored)
  assert.equal(economy(restored).awardBonus.ambition, 44) // Also earned Look Up after gathering.
})

test('a pre-update prestige save credits the two intermediate tiers even after inventory resets', () => {
  const old = newGame(1)
  old.awards = [25, 50, 100, 1000].map(n => `rockets:sling:${n}`)
  const { state } = decode(encode(old, 0), 0)
  assert.equal(state.rockets.sling, 0)
  assert.ok(state.awards.includes('rockets:sling:250'))
  assert.ok(state.awards.includes('rockets:sling:500'))
  assert.equal(economy(state).awardBonus.ambition, 34)
  assert.equal(economy(decode(encode(state, 0), 0).state).awardBonus.ambition, 34)
})

test('legacy Return for Deposit pays once and backfills higher tiers before offline income', () => {
  const s = newGame()
  s.awards = [1, 16, 16]
  s.rockets.bottle = 100
  const { state } = decode(encode(s, 0), 60000)
  assert.equal(state.stock.xp, productionUnits(100) * 0.25 * 1.1 * 60)
  assert.equal(economy(state).mult.bottles, 1.05)
  assert.equal(decode(encode(state, 60000), 60000).state.awards.length, state.awards.length)
  for (const key of ['16', 'rockets:bottle:25', 'rockets:bottle:999', '__proto__']) {
    assert.throws(() => decode(encode({ ...state, awards: [key] }, 0), 0))
  }
})

test('automatic Max buys award every crossed tier at purchase, not before or at next load', () => {
  const s = newGame()
  s.rockets.sling = 24
  s.automation.enabled = true
  s.automation.orders.push({ group: 'rockets', id: 'sling', target: 100 })
  const cost = quote(s, economy(s), 'rockets', 'sling', 76).cost.ambition
  s.stock.ambition = cost
  const initial = economy(s).passive.ambition
  const { state } = decode(encode(s, 0), 90000)
  const rate = productionUnits(100) * 0.2 * 1.1
  assert.equal(state.rockets.sling, 100)
  assert.ok(Math.abs(state.stock.ambition - (initial * 60 + rate * 30)) < 1e-6)
  assert.equal(economy(state).passive.ambition, rate)
})

test('Dyson mass production makes every thousandth unit affordable within mature storage', () => {
  const s = newGame()
  s.phase = 3
  for (const key in s.tech) s.tech[key] = 1
  s.worlds.desert = 1000
  s.rockets.bottle = 999
  assert.ok(quote(s, economy(s), 'rockets', 'bottle', 1).cost.scrap > 1e12)
  s.civilization.stages.sphere = 3
  Object.assign(s.buildings, { tanks: 1000, shed: 1000, hangar: 1000, vault: 1000 })
  for (const [group, catalog] of Object.entries(markets)) {
    for (const id in catalog) {
      s[group][id] = 999
      const e = economy(s)
      const { cost } = quote(s, e, group, id, 1)
      for (const key in cost) {
        assert.ok(cost[key] > 0 && cost[key] <= e.cap[key], `${id}: ${key}`)
        s.stock[key] = cost[key]
      }
      assert.ok(buy(s, e, group, id, Infinity), id)
      assert.equal(s[group][id], 1000)
    }
  }
  achievements(s)
  const e = economy(s)
  assert.ok(e.awardBonus.dna >= 20)
  assert.ok(e.awardBonus.minerals >= 20)
})

test('a fresh run reaches the Frontier without trading or seeded resources', t => {
  const s = newGame()
  s.galaxy.seed = 0
  s.finds.scrap = s.finds.bottles = 0
  // Two clicks per second at first, then check in less often as automation takes over.
  let interval = 15
  function waitFor(label, purchase) {
    const start = s.time
    while (!purchase()) {
      assert.ok(s.time - start < day, `${label} stalled for a full offline cycle`)
      s.lastAction = s.time
      advance(s, interval)
    }
  }
  function build(id, target) {
    const group = id in s.rockets ? 'rockets' : 'buildings'
    while (s[group][id] < target) {
      waitFor(id, () => {
        const e = economy(s)
        const batch = quote(s, e, group, id, Infinity)
        return buy(s, e, group, id, Math.min(batch.n, target - s[group][id]))
      })
    }
  }
  function research(id) { waitFor(id, () => learn(s, id)) }
  function construct(id, count = structures[id].stages.length) {
    if (structures[id].foundation && !s.tech[structures[id].foundation]) research(structures[id].foundation)
    for (let i = s.civilization.stages[id]; i < count; i++) {
      waitFor(structures[id].stages[i].name, () => startStage(s, id))
      const left = remaining(s, id)
      // Early stages get a prompt check-in; later, commission at the next session.
      advance(s, s.tech.beyond ? Math.ceil(left / interval) * interval : left)
      assert.ok(commissionStage(s, id))
    }
  }
  function click(key, n) { clicks(s, key, n); advance(s, n / 2) }
  const offSchedule = []
  function milestone(name, min, max) {
    const hours = s.time / 3600
    t.diagnostic(`${name}: ${hours.toFixed(2)}h`)
    if (hours < min || hours > max) offSchedule.push(`${name} took ${hours.toFixed(2)} hours, target ${min}–${max}`)
  }

  click('ambition', 10)
  build('sling', 1)
  click('dolans', 65)
  click('scrap', 15)
  click('bottles', 10)
  build('bottle', 1)
  assert.ok(recruit(s, economy(s), 3))
  for (const id of ['scavengers', 'collectors', 'sellers']) assign(s, id, 1)
  click('scrap', 100)
  click('bottles', 80)
  build('bottle', 6)
  click('ambition', 45)
  for (const id of ['notes', 'bed', 'algebra', 'recycling']) research(id)
  build('garage', 2)
  waitFor('helpers', () => recruit(s, economy(s), 10))
  assign(s, 'dreamers', 3)
  assign(s, 'scavengers', 1)
  assign(s, 'collectors', 1)
  assign(s, 'sellers', 5)
  build('pvc', 6)
  research('geometry')
  research('better')
  build('air', 10)
  build('sim', 5)
  research('calculus')
  build('sim2', 10)
  build('sim', 10)
  research('industry')
  assert.ok(s.time >= 20 * 60 && s.time <= 40 * 60, `Backyard took ${s.time / 60} min`)

  interval = 120
  build('plant', 3)
  waitFor('factory workers', () => recruit(s, economy(s), 75))
  assign(s, 'scavengers', 10)
  assign(s, 'smelters', 25)
  assign(s, 'drillers', 10)
  assign(s, 'refiners', 10)
  assign(s, 'scientists', 20)
  research('subsidies')
  build('tanks', 10)
  research('automation')
  build('moon', 6)
  build('apollo', 5)
  build('boogaloo', 5)
  research('comms')
  build('freighter', 3)
  build('apollo', 10)
  build('tanks', 25)
  build('reusable', 10)
  build('freighter', 10)
  build('apollo', 25)
  research('engineering')
  research('nightOps')
  build('plant', 4)
  assert.ok(recruit(s, economy(s), 25))
  assert.ok(assignCrew(s, 25))
  construct('elevator')
  research('travel')
  milestone('Travel', 3, 5)

  interval = 900
  assert.ok(assignCrew(s, -25))
  research('flightTraining')
  build('school', 50)
  build('dock', 4)
  assert.ok(depart(s, 'belt'))
  advance(s, 300)
  build('hangar', 10)
  waitFor('expedition', () => depart(s, 'europa'))
  build('lander', 3)
  advance(s, 1800)
  build('generation', 1)
  build('cruiser', 3)
  research('extraction')
  build('neumann', 5)
  waitFor('lunar survey', () => depart(s, 'moon'))
  advance(s, 60)
  for (let i = 0; i < 2; i++) waitFor('star survey', () => survey(s))
  build('neumann', 10)
  research('drills')
  build('generation', 10)
  construct('ring', 2)
  research('settlement')
  assert.equal(s.phase, 3)
  milestone('First colony', 10, 16)

  // Build life support and a supply chain, then shift to hourly check-ins.
  build('habitat', 1)
  build('pump', 2)
  build('vault', 10)
  build('farm', 5)
  waitFor('colonists', () => recruit(s, economy(s), 50, true))
  assign(s, 'biologists', 10)
  for (const [id, role] of ['mining', 'agriculture', 'research'].entries()) {
    waitFor(role, () => colonize(s, id, role))
  }
  assert.ok(setRoute(s, 0, 1, 50))
  assert.ok(setRoute(s, 1, 2, 50))
  research('cultures')
  build('dock', 25)
  build('bioreactor', 10)
  build('hangar', 50)
  research('autonomy')
  assert.ok(assignCrew(s, 25))
  construct('ring')
  assert.ok(assignCrew(s, -25))
  research('skin')
  research('growth')
  research('limbs')
  research('hive')
  research('sequencing')
  research('liquid')
  milestone('Evolution', 18, 24)

  interval = 3600
  build('ark', 10)
  build('neumann', 25)
  research('swarm')
  milestone('Swarm', 24, 48)
  research('beyond')
  interval = 6 * 3600 // Four visits per day once the late-game economy runs itself.
  build('living', 10)
  build('hangar', 130)
  build('vault', 50)
  build('living', 25)
  research('compression')
  research('modular')
  construct('sphere')
  milestone('Sphere', 48, 72)
  construct('engine')
  milestone('Engine', 96, 144)
  construct('universes')
  milestone('Artificial Universes', 168, 240)
  assert.deepEqual(offSchedule, [])
})
