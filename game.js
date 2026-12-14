import { resources, resourceKeys, rockets, buildings, workshop, markets, salvage, jobs, careers, research, missions, worlds, offers, gates, milestones } from './catalog.js'
import { add, affordable, counts, log, pay } from './model.js'
import { newAutomation, nextCycle, interval } from './automation.js'
import { newGalaxy, applyGalaxy, galaxyCount } from './galaxy.js'
import { newDispatch, applyDispatch, updateDispatch, carryDispatch } from './dispatch.js'
import { newCivilization, applyCivilization, civilizationPrestige } from './civilization.js'

export const day = 86400
const sum = values => Object.values(values).reduce((a, b) => a + b, 0)
const converters = Object.keys(jobs).filter(id => jobs[id].input)
const generators = Object.keys(jobs).filter(id => !jobs[id].input)
const crewFor = Object.fromEntries(Object.entries(jobs).map(([id, job]) => [job.key, id]))
const storageFor = {}
for (const id in buildings) {
  for (const key in buildings[id].storage) storageFor[key] = id
}
export const hireCost = { dolans: 20 }
export const worldCost = { minerals: 500000, ship: 10, fuel: 30000 }

export function newGame(prestige = 0) {
  return {
    version: 1, saved: Date.now(), time: 0, phase: 0, prestige, career: 0, workers: 0, population: 0,
    stock: counts(resources), rockets: counts(rockets), buildings: counts(buildings), workshop: counts(workshop), worlds: counts(worlds),
    jobs: counts(jobs), tech: counts(research), away: counts(missions), finds: { scrap: Math.random(), bottles: Math.random() },
    clicks: 0, launches: 0, trips: 0, trades: 0, trade: -1, traderAt: 120, traderEnds: 0,
    events: [], awards: [], motion: true, sound: false,
    galaxy: newGalaxy(), dispatch: newDispatch(), civilization: newCivilization(), automation: newAutomation(),
  }
}
export const claimed = s => sum(s.jobs) + Object.keys(missions).reduce((a, k) => a + (s.away[k] ? missions[k].crew : 0), 0)
export const idle = s => s.workers + s.population - claimed(s)
export const totalRockets = s => sum(s.rockets)
export const totalBuildings = s => sum(s.buildings)
export const totalWorlds = s => sum(s.worlds) + galaxyCount(s)
export const prestigeGain = s => s.phase === 3 ? 1 + s.tech.swarm + s.tech.beyond + civilizationPrestige(s) : 0
export const badges = [
  ['Look Up', 'Stare at the sky', s => s.clicks > 0 && s.stock.ambition >= 1],
  ['Lift Off', 'Own a Bottle Rocket', s => s.rockets.bottle > 0],
  ['Help Wanted', 'Recruit your first helper', s => s.workers > 0],
  ['On the Payroll', 'Get hired at McDoodles', s => s.career > 0],
  ['Fleet Manager', 'Own 100 generators', s => totalRockets(s) >= 100],
  ['Handshake', 'Trade with a merchant', s => s.trades > 0],
  ['Heavy Industry', 'Start building real rockets', s => s.phase >= 1],
  ['Out There', 'Complete an expedition', s => s.trips > 0],
  ['Second Home', 'Settle a planet', s => s.phase === 3],
  ['Posthuman', 'Abandon biological limitations', s => s.tech.beyond],
  ['Star Power', 'Complete a Dyson Swarm', s => s.tech.swarm],
  ['Once More', 'Prestige for the first time', s => s.prestige > 0],
]
export function achievements(s) {
  for (let i = 0; i < badges.length; i++) {
    if (!s.awards.includes(i) && badges[i][2](s)) {
      s.awards.push(i)
      log(s, `Achievement: ${badges[i][0]}`, 'gold')
    }
  }
}
export function multiplier(n) {
  let m = 1
  for (const threshold of milestones) {
    if (n < threshold) break
    m *= 2
  }
  return m
}
export function productionUnits(n) {
  return n * multiplier(n)
}

// Report the next storage bottleneck. A single depot can cover several ingredients.
export function storageNeeded(s, e, cost) {
  for (const key in cost) {
    if (cost[key] <= e.cap[key]) continue
    const id = storageFor[key], { storage } = buildings[id]
    const owned = s.buildings[id]
    let extra = 0
    for (const k in storage) {
      if (cost[k] > e.cap[k]) extra = Math.max(extra, Math.ceil((cost[k] - e.cap[k]) / storage[k]))
    }
    // Invert productionUnits, including capacity jumps at milestones.
    let target = productionUnits(owned) + extra
    for (const threshold of milestones) {
      if (target <= threshold) break
      target = Math.max(threshold, Math.ceil(target / 2))
    }
    return { id, count: target - owned }
  }
}

// Only active workers support equipment. 25 add 50%; even a huge crew adds less than 100%.
export function crewBonus(n) {
  return n / (25 + n)
}
export function crewRate(e, id, n) {
  const { key, rate } = jobs[id]
  return n * rate * e.labor * e.mult[key] + e.passive[key] * crewBonus(n)
}
export function productionGain(e, f, key, amount) {
  return amount * e.mult[key] * (1 + crewBonus(f.activity[crewFor[key]] || 0))
}

export function jobInput(s, id) {
  if (id === 'biologists') {
    if (s.tech.silicon) return { metal: 2 }
    if (s.tech.skin) return { food: 1, water: 2 }
  }
  return jobs[id].input
}
export function growthCost(s) {
  return { food: s.tech.skin ? 10 : 20, water: 20 }
}

// Derived values are recomputed after purchases, not stored in a save.
export function economy(s) {
  const cap = {}, mult = {}, passive = counts(resources)
  const bonus = 1 + s.prestige
  for (const k of resourceKeys) {
    cap[k] = resources[k][3] ?? Infinity
    mult[k] = bonus
  }
  let capacity = 3 + 500 * s.tech.ring, housing = 0, area = 100 * s.tech.ring, used = 0
  for (const id in s.tech) {
    if (!s.tech[id]) continue
    const mods = research[id].mult
    for (const k in mods) mult[k] *= mods[k]
  }
  for (const id in workshop) {
    const level = s.workshop[id]
    if (!level) continue
    const { boost } = workshop[id]
    for (const k in boost) mult[k] *= 1 + boost[k] * level / 100
  }
  for (const id in worlds) {
    area += worlds[id].land * s.worlds[id]
    add(passive, worlds[id].output, s.worlds[id])
  }
  for (const id in buildings) {
    const n = s.buildings[id]
    if (!n) continue
    const b = buildings[id]
    capacity += (b.capacity || 0) * n
    housing += (b.housing || 0) * n
    used += (b.land || 0) * n
    const units = productionUnits(n)
    add(cap, b.storage, units)
    add(passive, b.output, units)
  }
  for (const id in rockets) {
    const n = s.rockets[id]
    if (n) add(passive, rockets[id].output, productionUnits(n))
  }
  area += applyGalaxy(s, passive)
  applyDispatch(s, passive, mult)
  applyCivilization(s, passive, mult)
  for (const k of resourceKeys) passive[k] *= mult[k]
  const base = { ...passive }
  const land = area * (1 + s.tech.radiation) - used
  const e = { cap, mult, passive, base, capacity, land, labor: s.tech.limbs ? 10 : 1, housing: s.tech.liquid ? Infinity : housing }
  for (const id of generators) {
    if (s.jobs[id]) base[jobs[id].key] += crewRate(e, id, s.jobs[id])
  }
  return e
}

// Input stocks feed terminal outputs. When a shared input is empty, job row order breaks ties.
export function flow(s, e) {
  const rate = { ...e.base }, activity = { ...s.jobs }
  let shortages
  for (const id of converters) {
    if (!s.jobs[id]) continue
    const input = jobInput(s, id), { key } = jobs[id]
    let busy = s.stock[key] >= e.cap[key] ? 0 : s.jobs[id]
    for (const k in input) {
      if (!s.stock[k] && rate[k] < busy * input[k]) {
        busy = rate[k] / input[k]
        shortages ??= {}
        shortages[id] = k
      }
    }
    activity[id] = busy
    add(rate, input, -busy)
    rate[key] += crewRate(e, id, busy)
  }
  for (const k of resourceKeys) if (s.stock[k] >= e.cap[k] && rate[k] > 0) rate[k] = 0
  return { rate, activity, shortages }
}
function loot(s, e, key, amount) {
  if (!amount) return
  const { component: rare, amount: perFind } = salvage[key]
  s.finds[key] += amount / perFind
  const count = Math.floor(s.finds[key])
  if (count) {
    s.finds[key] -= count
    if (!s.stock[rare]) log(s, `Found ${resources[rare][0].toLowerCase()}!`, 'good')
    s.stock[rare] = Math.min(e.cap[rare], s.stock[rare] + count)
  }
}
export function salvageLimit(s, e, key) {
  const { component, amount } = salvage[key]
  return Math.floor(Math.min(s.stock[key] / amount, e.cap[component] - s.stock[component]))
}
export function recycle(s, e, key, n) {
  const { component, amount } = salvage[key]
  if (!Number.isInteger(n) || n < 1 || n > salvageLimit(s, e, key)) return false
  s.stock[key] -= n * amount
  s.stock[component] += n
  return true
}
export function clickYield(s, e, k) {
  return (k === 'dolans' ? careers[s.career][1] : 1) * e.mult[k] + e.base[k] * 0.1
}
export function gather(s, e, k) {
  if (!resources[k]?.[2] || s.phase < resources[k][1]) return 0
  const amount = Math.min(e.cap[k] - s.stock[k], clickYield(s, e, k))
  if (amount <= 0) return 0
  s.stock[k] += amount
  s.clicks++
  if (k === 'scrap' || k === 'bottles') loot(s, e, k, amount)
  return amount
}
export function maxFlat(s, cost, cap) {
  let count = cap
  for (const k in cost) count = Math.min(count, Math.floor(s.stock[k] / cost[k]))
  return count
}
export function unlocked(s, item) {
  return s.phase >= item.phase && (!item.requires || s.tech[item.requires])
}
export function quote(s, e, group, id, quantity, reserves, target = Infinity) {
  const item = markets[group][id]
  const factor = group === 'workshop' ? 2 : group === 'rockets' ? 1.15 : 1.12
  const scale = factor ** s[group][id]
  const limit = Math.min(target - s[group][id], item.land ? Math.floor(e.land / item.land) : Infinity)
  const price = n => {
    const cost = {}
    const times = scale * Math.expm1(n * Math.log(factor)) / (factor - 1)
    for (const k in item.cost) cost[k] = Math.ceil(item.cost[k] * times - 1e-8)
    return cost
  }
  let n = quantity
  if (n === Infinity) {
    let budget = Infinity
    for (const k in item.cost) budget = Math.min(budget, Math.max(0, s.stock[k] - (reserves?.[k] || 0)) / item.cost[k])
    n = Math.min(limit, Math.floor(Math.log1p(budget * (factor - 1) / scale) / Math.log(factor) + 1e-10))
    if (n > 0 && !affordable(s, price(n), 1, reserves)) n--
    n = Math.max(1, n)
  }
  const cost = price(n)
  return { cost, n, ok: unlocked(s, item) && n <= limit && affordable(s, cost, 1, reserves) }
}
export function buy(s, e, group, id, quantity, reserves, target) {
  const { cost, n, ok } = quote(s, e, group, id, quantity, reserves, target)
  if (!ok || !pay(s, cost)) return false
  const item = markets[group][id]
  s[group][id] += n
  if (group === 'rockets') s.launches += n
  log(s, group === 'workshop' ? `${item.name} upgraded to level ${s[group][id]}.` : `Built ${n} × ${item.name}.`, 'good')
  return true
}
export function learn(s, id) {
  const item = research[id]
  if (s.tech[id] || !unlocked(s, item) || !pay(s, item.cost)) return false
  s.tech[id] = 1
  log(s, `${item.name} complete.`, 'good')
  if (id === gates[s.phase]) {
    s.phase++
    if (s.phase === 2) s.stock.ship += 3
    if (s.phase === 3) s.worlds.garden++
  }
  return true
}
export function promote(s) {
  const next = careers[s.career + 1]
  if (!next || !pay(s, next[2])) return false
  s.career++
  log(s, `New job: ${next[0]}.`, 'good')
  return true
}
export function recruit(s, e, n, colony = false) {
  if (colony && s.phase < 3) return false
  const size = colony && s.tech.growth ? 5 : 1
  const room = colony ? e.housing - s.population : e.capacity - s.workers
  if (n < 1 || n * size > room || !pay(s, colony ? growthCost(s) : hireCost, n)) return false
  if (colony) s.population += n * size
  else s.workers += n
  log(s, `Added ${n * size} ${colony ? 'colonist' : 'helper'}${n * size === 1 ? '' : 's'}.`)
  return true
}
export function assign(s, id, delta) {
  if (!unlocked(s, jobs[id])) return false
  const n = Math.max(-s.jobs[id], Math.min(delta, idle(s)))
  s.jobs[id] += n
  return n !== 0
}
export function settle(s, id) {
  if (s.phase < 3 || !pay(s, worldCost)) return false
  s.worlds[id]++
  log(s, `Settled a ${worlds[id].name}.`, 'good')
  return true
}
export function depart(s, id) {
  const m = missions[id]
  if (s.phase < 2 || s.away[id] || idle(s) < m.crew || s.stock.ship < m.ships) return false
  return launch(s, id)
}
function launch(s, id) {
  const m = missions[id]
  s.stock.ship -= m.ships
  s.away[id] = s.time + m.duration
  log(s, `${m.name} departed.`)
  return true
}
function arrivals(s, e) {
  for (const id in missions) {
    if (!s.away[id] || s.time < s.away[id]) continue
    const m = missions[id]
    s.away[id] = 0
    s.trips++
    const dna = m.dna * (Math.random() < 0.2 ? 5 : 1)
    const found = Math.min(m.minerals, Math.floor(e.cap.minerals - s.stock.minerals))
    s.stock.minerals += found
    s.stock.dna += dna
    log(s, `${m.name} returned: +${found} exotics, +${dna} DNA.`, 'good')
  }
}
export function trade(s, e) {
  const offer = offers[s.trade]
  if (!offer) return false
  for (const k in offer.reward) if (s.stock[k] + offer.reward[k] > e.cap[k]) return false
  if (!pay(s, offer.cost)) return false
  add(s.stock, offer.reward, 1)
  s.trades++
  s.trade = -1
  log(s, 'Trade complete.', 'good')
  return true
}

// Only explicitly managed jobs can give up workers for a launch. Manual assignments stay put.
export function automate(s, e) {
  const { orders, reserve, jobs: targets, hire, repeat } = s.automation
  for (const { group, id, target } of orders) {
    if (s[group][id] >= target) continue
    if (group === 'tech') {
      if (!affordable(s, research[id].cost, 1, reserve) || !learn(s, id)) continue
    } else if (!buy(s, e, group, id, Infinity, reserve, target)) continue
    e = economy(s)
  }
  const wanted = Math.min(hire, e.capacity) - s.workers
  if (wanted > 0) {
    const budget = Math.floor((s.stock.dolans - (reserve.dolans || 0)) / hireCost.dolans)
    if (budget > 0) recruit(s, e, Math.min(wanted, budget))
  }
  let available = idle(s)
  for (const id in targets) available += s.jobs[id]
  for (const id in repeat) {
    const m = missions[id]
    if (s.away[id] || available < m.crew || s.stock.ship - (reserve.ship || 0) < m.ships) continue
    available -= m.crew
    // Staff targets are reconciled below, before production resumes.
    launch(s, id)
  }
  let changed = false
  for (const id in targets) {
    const n = Math.min(available, targets[id])
    available -= n
    if (s.jobs[id] !== n) {
      s.jobs[id] = n
      changed = true
    }
  }
  return changed ? economy(s) : e
}

// Integrate to the next full/empty buffer, mission return or scheduled order, not individual ticks.
export function advance(s, elapsed, e = economy(s)) {
  if (elapsed <= 0) return e
  const end = s.time + Math.min(elapsed, day)
  let cycle = s.automation.enabled ? nextCycle(s) : Infinity
  while (s.time < end) {
    const { rate, activity } = flow(s, e)
    let next = Math.min(end, cycle)
    for (const id in s.away) if (s.away[id]) next = Math.min(next, s.away[id])
    let boundary = null
    for (const k of resourceKeys) {
      if (!rate[k]) continue
      const dt = rate[k] < 0 ? -s.stock[k] / rate[k] : (e.cap[k] - s.stock[k]) / rate[k]
      if (s.time + dt < next) {
        next = s.time + dt
        boundary = k
      }
    }
    const dt = next - s.time
    for (const k of resourceKeys) {
      if (rate[k]) s.stock[k] = Math.min(e.cap[k], Math.max(0, s.stock[k] + dt * rate[k]))
    }
    if (boundary) s.stock[boundary] = rate[boundary] > 0 ? e.cap[boundary] : 0
    for (const k of ['scrap', 'bottles']) {
      const used = activity.sellers + (k === 'scrap' ? 2 * activity.smelters : 0)
      loot(s, e, k, Math.max(0, rate[k] + used) * dt)
    }
    s.time = next
    arrivals(s, e)
    if (next === cycle) {
      e = automate(s, e)
      achievements(s)
      cycle += interval
    }
  }
  updateDispatch(s)
  if (s.trade >= 0 && end >= s.traderEnds) s.trade = -1
  if (end >= s.traderAt) {
    const last = s.traderAt + Math.floor((end - s.traderAt) / 300) * 300
    s.traderAt = last + 300
    s.traderEnds = last + 120
    if (end < s.traderEnds) {
      const pool = offers.filter(o => !o.phase || o.phase <= s.phase)
      s.trade = Math.floor(Math.random() * pool.length)
      log(s, 'A trader has arrived.', 'gold')
    }
  }
  return e
}
export function resetRun(s) {
  const gain = prestigeGain(s)
  if (!gain) return s
  const next = newGame(s.prestige + gain)
  next.awards = [...s.awards]
  carryDispatch(s, next)
  next.motion = s.motion
  next.sound = s.sound
  log(next, `New run · ×${next.prestige + 1} production.`, 'gold')
  return next
}
