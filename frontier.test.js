import test from 'node:test'
import assert from 'node:assert/strict'
import { day, economy, newGame } from './game.js'
import { decode, encode } from './save.js'
import { structures, paths, buildDuration } from './civilization.js'
import { system } from './galaxy.js'
import { expeditions, frontierGoal, frontierPrestige, frontierRemaining, launchFrontier, assistFrontier, welcomeFrontier, loadFrontier } from './frontier.js'

function universe() {
  const s = newGame()
  s.phase = 3
  for (const key in s.tech) s.tech[key] = 1
  for (const id in structures) s.civilization.stages[id] = structures[id].stages.length
  Object.assign(s.buildings, { hangar: 200, vault: 100 })
  Object.assign(s.rockets, { apollo: 25, boogaloo: 25, ark: 25, living: 25 })
  s.population = 1e7
  const g = s.galaxy, roles = ['mining', 'agriculture', 'research', 'manufacturing']
  g.seed = 0
  g.surveyed = 12
  const ports = Array.from({ length: g.surveyed }, (_, i) => system(g, i).planets).flat().slice(0, 20)
  ports.forEach(({ id }, i) => {
    g.colonies[id] = roles[i % 4]
    g.routes[id] = { to: ports[i % 4 === 3 ? i - 3 : i + 1].id, share: 50 }
  })
  return s
}

function launch(s, charter) {
  const trip = expeditions[s.frontier.history.length]
  Object.assign(s.stock, trip.charters[charter].cost)
  assert.ok(launchFrontier(s, charter))
  return trip
}

test('an unfinished universe, wrong cargo, small shipments or a thin crew cannot spend launch stock', () => {
  const s = universe(), g = s.galaxy, cost = expeditions[0].charters[0].cost
  Object.assign(s.stock, cost)
  s.civilization.stages.universes--
  assert.equal(launchFrontier(s, 0), false)
  s.civilization.stages.universes++
  const labs = Object.keys(g.colonies).filter(id => g.colonies[id] === 'research')
  for (const id of labs.slice(1)) g.routes[id].share = 25
  assert.equal(launchFrontier(s, 0), false)
  const lane = g.routes[labs[1]], factory = lane.to
  lane.share = 50
  lane.to = +labs[0]
  assert.equal(launchFrontier(s, 0), false)
  lane.to = factory
  s.population = 50
  assert.equal(launchFrontier(s, 0), false)
  s.population = 1e7
  assert.ok(launchFrontier(s, 0))
  for (const key in cost) assert.equal(s.stock[key], 0)
  assert.equal(launchFrontier(s, 1), false)
})

test('one-shot assists shorten an offline flight, but only welcoming the crew grants production and prestige', () => {
  const s = universe(), trip = launch(s, 0)
  const original = frontierRemaining(s)
  assert.equal(welcomeFrontier(s), false)
  assert.equal(assistFrontier(s, 0), false)
  assert.equal(frontierRemaining(s), original)
  Object.assign(s.stock, trip.assists[0].cost)
  assert.ok(assistFrontier(s, 0))
  const left = frontierRemaining(s)
  assert.ok(left > 0 && left < original)
  Object.assign(s.stock, trip.assists[0].cost)
  assert.equal(assistFrontier(s, 0), false)
  assert.equal(frontierRemaining(s), left)
  // The crew already left; closing the shipping lanes must not invalidate the save.
  s.galaxy.routes = {}
  const { state } = decode(encode(s, 0), (left + 1) * 1000)
  assert.equal(frontierRemaining(state), 0)
  Object.assign(state.stock, trip.assists[1].cost)
  assert.equal(assistFrontier(state, 1), false)
  const before = economy(state).mult
  assert.equal(frontierPrestige(state), 0)
  assert.ok(welcomeFrontier(state))
  assert.equal(welcomeFrontier(state), false)
  assert.ok(frontierPrestige(state) > 0)
  assert.ok(economy(state).mult.data > before.data)
  assert.equal(economy(state).mult.dna, before.dna)
})

test('a long chain of perfectly matched exports is not a closed loop; feeder mines cannot double-count a loop', () => {
  const s = universe(), { routes } = s.galaxy
  for (let i = 0; i < 3; i++) {
    launch(s, 1)
    s.time += frontierRemaining(s)
    assert.ok(welcomeFrontier(s))
  }
  const ids = Object.keys(routes).map(Number)
  ids.forEach((id, i) => { routes[id].to = ids[(i + 1) % ids.length] })
  const last = expeditions[3]
  Object.assign(s.stock, last.charters[1].cost)
  assert.equal(launchFrontier(s, 1), false)
  routes[ids[3]].to = ids[0]
  assert.ok(launchFrontier(s, 1))
  routes[ids[4]].to = ids[1]
  Object.assign(s.stock, last.assists[0].cost)
  assert.equal(assistFrontier(s, 0), false)
  routes[ids[4]].to = ids[5]
  routes[ids[7]].to = ids[4]
  assert.ok(assistFrontier(s, 0))
})

function network() {
  const s = universe(), g = s.galaxy
  Object.assign(s.rockets, { boogaloo: 30, lander: 40, freighter: 50, bottle: 100, sling: 150 })
  for (const [id, path] of Object.entries(paths)) {
    const learned = Object.keys(path.branches)
    s.civilization.paths[id] = { learned, active: learned[0] }
  }
  s.civilization.path = 'biological'
  g.surveyed = 24
  g.routes = {}
  const roles = ['mining', 'agriculture', 'research', 'manufacturing']
  for (let i = 0; i < g.surveyed; i++) {
    const star = system(g, i)
    const next = system(g, i % 4 === 3 ? i - 3 : i + 1)
    for (const p of star.planets) g.colonies[p.id] = roles[i % 4]
    for (let j = 0; j < 2; j++) g.routes[star.planets[j].id] = { to: next.planets[j].id, share: 50 }
  }
  return s
}

test('the four-flight finale in an old save opens the second half, with distinct stars required for interstellar mail', () => {
  const s = network()
  for (let i = 0; i < 4; i++) {
    launch(s, 0)
    s.time += frontierRemaining(s)
    assert.ok(welcomeFrontier(s))
  }
  const { state } = decode(encode(s, 0), 0)
  assert.equal(frontierGoal(state).complete, false)
  launch(state, 0)
  state.time += frontierRemaining(state)
  assert.ok(welcomeFrontier(state))
  for (let i = 5; i < 24; i++) {
    const [a,b] = system(state.galaxy, i).planets
    state.galaxy.routes[a.id].to = b.id
    state.galaxy.routes[b.id].share = 25
  }
  Object.assign(state.stock, expeditions[5].charters[0].cost)
  assert.equal(launchFrontier(state, 0), false)
  state.galaxy.routes[system(state.galaxy, 5).planets[1].id].share = 50
  assert.ok(launchFrontier(state, 0))
})

test('fastest fresh campaign takes at least twelve days; a convoy sacrifices speed for more prestige', () => {
  function complete(charter) {
    const s = network()
    for (const trip of expeditions) {
      launch(s, charter)
      trip.assists.forEach(({ cost }, i) => {
        Object.assign(s.stock, cost)
        assert.ok(assistFrontier(s, i))
      })
      s.time += frontierRemaining(s)
      assert.equal(frontierGoal(s).complete, false)
      assert.ok(welcomeFrontier(s))
    }
    assert.ok(frontierGoal(s).complete)
    assert.equal(frontierGoal(s).progress, 1)
    assert.equal(launchFrontier(s, 0), false)
    assert.deepEqual(loadFrontier(s.frontier, s), s.frontier)
    return s
  }
  const express = complete(0), convoy = complete(1)
  const early = newGame()
  let construction = 0
  for (const item of Object.values(structures)) {
    for (const stage of item.stages) construction += buildDuration(item.phase < 3 ? early : express, stage)
  }
  assert.ok(construction + express.time >= 12 * day)
  assert.ok(express.time < convoy.time)
  assert.ok(construction + convoy.time <= 21 * day)
  assert.ok(frontierPrestige(convoy) > frontierPrestige(express))
  assert.ok(economy(convoy).mult.dna > economy(express).mult.dna)
})

test('saves reject impossible charter choices, premature returns, overlapping flights and missing prerequisites', () => {
  const s = universe()
  launch(s, 0)
  const first = s.frontier.flight
  const reject = (flight, history = []) => assert.throws(() => loadFrontier({ history, flight }, s))
  for (const start of [-1, NaN, Infinity, s.time + 1]) reject({ ...first, start })
  for (const charter of ['constructor', '1', -1, 0.5, 2]) reject({ ...first, charter })
  for (const assists of [null, [], [true], [true, 1], [false, false, true]]) reject({ ...first, assists })
  reject(null, [first])
  s.time += frontierRemaining(s)
  reject(first, [first])
  s.civilization.stages.universes--
  reject(first)
  reject(null, [first])
})
