import test from 'node:test'
import assert from 'node:assert/strict'
import { achievements, advance, badges, day, economy, newGame, resetRun } from './game.js'
import { gates, phases } from './catalog.js'
import { decode, encode } from './save.js'
import { buildGenerator, claimContract, dispatchReady, encounters, loadDispatch, resolveEvent, updateDispatch } from './dispatch.js'

test('prestige keeps blueprint rights and bonuses, not generators or another payout', () => {
  const s = newGame()
  s.stock.scrap = 100
  s.stock.dolans = 1000
  assert.equal(claimContract(s, 'fair'), false)
  assert.equal(buildGenerator(s, 'fair'), false)
  s.rockets.bottle = 5
  s.buildings.telescope = 3
  s.buildings.library = 1
  assert.ok(dispatchReady(s))
  assert.ok(claimContract(s, 'fair'))
  assert.ok(claimContract(s, 'atlas'))
  assert.ok(s.stock.dolans > 1000)
  assert.equal(dispatchReady(s), false)
  const before = economy(s)
  assert.ok(buildGenerator(s, 'fair'))
  assert.ok(economy(s).base.xp > before.base.xp)
  const paid = s.stock.dolans
  assert.equal(buildGenerator(s, 'fair'), false)
  assert.equal(claimContract(s, 'fair'), false)
  assert.equal(s.stock.dolans, paid)

  s.phase = 3
  const next = resetRun(s)
  const { state } = decode(encode(next, 1000), 1000)
  assert.equal(economy(state).base.xp, 0)
  assert.ok(economy(state).mult.ambition > economy(newGame(state.prestige)).mult.ambition)
  state.rockets.bottle = 5
  assert.equal(claimContract(state, 'fair'), false)
  assert.equal(state.stock.dolans, 0)
  state.stock.dolans = 1000
  state.stock.scrap = 100
  assert.ok(buildGenerator(state, 'fair'))
})

test('a pending event survives offline time without expiring or banking more rewards', () => {
  const s = newGame()
  advance(s, day)
  const id = s.dispatch.pending
  assert.ok(id)
  const { state } = decode(encode(s, 1000), 1000 + day * 1000)
  assert.equal(state.dispatch.pending, id)
  assert.deepEqual(state.stock, s.stock)
  const e = economy(state)
  assert.ok(resolveEvent(state, e, id, 0))
  const earned = { ...state.stock }
  updateDispatch(state)
  assert.equal(dispatchReady(state), false)
  assert.equal(resolveEvent(state, e, id, 0), false)
  assert.deepEqual(state.stock, earned)
})

test('each phase cycles through its own events across reloads, with no back-to-back repeats', () => {
  let s = newGame()
  for (let phase = 0; phase < phases.length; phase++) {
    if (phase) s.tech[gates[phase - 1]] = 1
    s.phase = phase
    const unseen = new Set(Object.keys(encounters).filter(id => encounters[id].phase === phase))
    let previous
    do {
      advance(s, s.dispatch.nextAt - s.time)
      const id = s.dispatch.pending
      assert.ok(unseen.delete(id), `duplicate or out-of-phase event: ${id}`)
      assert.ok(resolveEvent(s, economy(s), id, 0))
      previous = id
      s = decode(encode(s, 0), 0).state
    } while (unseen.size)
    advance(s, s.dispatch.nextAt - s.time)
    assert.notEqual(s.dispatch.pending, previous)
    assert.ok(resolveEvent(s, economy(s), s.dispatch.pending, 0))
  }
  assert.ok(s.awards.some(i => badges[i].name === 'Please Hold'))
})

test('old saves credit milestones once and prestige keeps awards but resets event counts', () => {
  const old = newGame()
  old.phase = 3
  for (const gate of gates) old.tech[gate] = 1
  old.awards = [1]
  old.rockets.bottle = 25
  delete old.dispatch.answered
  delete old.dispatch.seen
  const s = decode(encode(old, 0), 75000).state
  const titles = state => state.awards.map(i => badges[i].name)
  assert.ok(titles(s).includes('Lift Off'))
  assert.ok(titles(s).includes('Return for Deposit'))
  const id = s.dispatch.pending
  assert.ok(resolveEvent(s, economy(s), id, 0))
  assert.equal(resolveEvent(s, economy(s), id, 0), false)
  achievements(s)
  achievements(s)
  assert.equal(s.dispatch.answered, 1)
  const next = resetRun(s)
  assert.equal(next.dispatch.answered, 0)
  assert.equal(titles(next).filter(name => name === 'Is This Thing On?').length, 1)
  assert.equal(titles(next).filter(name => name === 'Return for Deposit').length, 1)
})

test('a blocked response spends nothing and replacing an event bonus removes the old one', () => {
  const s = newGame()
  const initial = economy(s)
  s.dispatch.pending = 'grant'
  s.dispatch.nextAt = 0
  s.stock.circuits = 100
  assert.ok(resolveEvent(s, initial, 'grant', 1))
  assert.ok(economy(s).mult.xp > initial.mult.xp)
  s.phase = 1
  s.dispatch.pending = 'flare'
  s.dispatch.nextAt = 0
  const e = economy(s)
  s.stock.fuel = e.cap.fuel
  const paid = s.stock.circuits
  assert.equal(resolveEvent(s, e, 'flare', 1), false)
  assert.equal(s.stock.circuits, paid)
  s.stock.fuel = 0
  s.stock.circuits = 0
  assert.equal(resolveEvent(s, e, 'flare', 1), false)
  assert.equal(s.stock.fuel, 0)
  s.stock.circuits = paid
  assert.ok(resolveEvent(s, e, 'flare', 1))
  assert.ok(s.stock.circuits < paid && s.stock.fuel > 0)
  assert.equal(economy(s).mult.xp, initial.mult.xp)
  assert.ok(economy(s).mult.fuel > e.mult.fuel)
})

test('imports reject forged generators, unearned phase rewards and inherited names', () => {
  const s = newGame()
  for (const invalid of [
    { status: { atlas: 2 } }, { status: { weather: 1 } }, { status: { fair: 0.5 } },
    { status: { ['__proto__']: 1 } }, { nextAt: Infinity }, { nextAt: -1 },
    { pending: 'toString', nextAt: 0 }, { pending: 'debris', nextAt: 0 }, { focus: 'dna' },
    { answered: -1 }, { answered: 2, seen: ['grant', 'grant'] }, { answered: 1, seen: ['flare'] },
    { answered: 1, seen: ['grant'], pending: 'grant', nextAt: 0 },
  ]) assert.throws(() => loadDispatch({ ...s.dispatch, ...invalid }, s))
  const veteran = newGame(1)
  assert.throws(() => loadDispatch({ ...veteran.dispatch, status: { weather: 2 } }, veteran))
})
