import { resources, resourceKeys, rockets, buildings, workshop, markets, salvage, jobs, careers, research, upgrades, missions, worlds, offers, gates, milestones } from './catalog.js'
import { add, affordable, counts, credit, log, markUnlock, pay } from './model.js'
import { applyInvestments, investments, rareChance, researchCost } from './investments.js'
import { newMetrics, observeResearch, pendingResearch, recordInterval } from './metrics.js'
import { newAutomation, nextCycle, interval } from './automation.js'
import { newGalaxy, applyGalaxy, galaxyCount, systemLimit } from './galaxy.js'
import { newDispatch, applyDispatch, updateDispatch, carryDispatch, contracts } from './dispatch.js'
import { newCivilization, applyCivilization, civilizationPrestige, advanceConstruction, nextConstruction, processConstruction } from './civilization.js'
import { newFrontier, applyFrontier, frontierPrestige, expeditions } from './frontier.js'
import { missingRequirement, matchedRoutes } from './requirements.js'

export const day = 86400
export const offlineLimit = 14 * day
export const activeWindow = 60 * 60
export const idleEfficiency = s => s.tech.autonomy ? 1 : s.tech.nightOps ? 0.65 : 0.35
export const resting = s => s.time >= s.lastAction + activeWindow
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
    version: 1, saved: Date.now(), time: 0, lastAction: 0, phase: 0, prestige, career: 0, workers: 0, population: 0,
    stock: counts(resources), rockets: counts(rockets), buildings: counts(buildings), workshop: counts(workshop), worlds: counts(worlds),
    jobs: counts(jobs), tech: counts(research), away: counts(missions), finds: { scrap: Math.random(), bottles: Math.random() },
    clicks: 0, launches: 0, trips: 0, trades: 0, trade: -1, traderAt: 120, traderEnds: 0,
    events: [], awards: [], motion: true, sound: false,
    investments: counts(investments), metrics: newMetrics(),
    galaxy: newGalaxy(), dispatch: newDispatch(), civilization: newCivilization(), automation: newAutomation(), frontier: newFrontier(),
  }
}
export const claimed = s => s.civilization.crew + sum(s.jobs) + Object.keys(missions).reduce((a, k) => a + (s.away[k] ? missions[k].crew : 0), 0)
export const idle = s => s.workers + s.population - claimed(s)
export const totalRockets = s => sum(s.rockets)
export const totalBuildings = s => sum(s.buildings)
export const totalWorlds = s => sum(s.worlds) + galaxyCount(s)
export const prestigeGain = s => s.phase === 3 ? 1 + s.tech.swarm + s.tech.beyond + civilizationPrestige(s) + frontierPrestige(s) : 0
function badge(group, icon, name, hint, resource, count, target = 1) {
  return { group, icon, name, hint, resource, count, target, percent: 5 }
}
function completed(items, catalog) {
  let n = 0
  for (const id in catalog) if (items[id]) n++
  return n
}

// The original awards have numeric save IDs. New ownership tiers use catalog keys
// so inserting an item never changes the rewards on an existing save.
const original = [
  badge('Backyard', 'Telescope', 'Look Up', 'Stare at the sky', 'ambition', s => s.clicks > 0 && s.stock.ambition >= 1),
  badge('Backyard', 'Rocket', 'Lift Off', 'Own a Bottle Rocket', 'bottles', s => s.rockets.bottle),
  badge('Backyard', 'UserPlus', 'Help Wanted', 'Recruit your first helper', 'scrap', s => s.workers),
  badge('Backyard', 'BriefcaseBusiness', 'On the Payroll', 'Get hired at McDoodles', 'dolans', s => s.career),
  badge('Industry', 'Boxes', 'Fleet Manager', 'Own 100 generators', 'data', totalRockets, 100),
  badge('Operations', 'Handshake', 'Handshake', 'Trade with a merchant', 'dolans', s => s.trades),
  badge('Industry', 'Factory', 'Heavy Industry', 'Start building real rockets', 'metal', s => s.phase),
  badge('Exploration', 'Orbit', 'Out There', 'Complete an expedition', 'minerals', s => s.trips),
  badge('Colonization', 'House', 'Second Home', 'Settle a planet', 'food', s => s.phase === 3),
  badge('Colonization', 'Dna', 'Posthuman', 'Abandon biological limitations', 'dna', s => s.tech.beyond),
  badge('Megastructures', 'Sun', 'Star Power', 'Complete a Dyson Swarm', 'data', s => s.tech.swarm),
  badge('Frontier', 'RotateCcw', 'Once More', 'Prestige for the first time', 'xp', s => s.prestige),
  badge('Industry', 'Moon', 'Paul’s Back', 'Build both A Paul-O rockets', 'fuel', s => s.rockets.apollo && s.rockets.boogaloo),
  badge('Colonization', 'Route', 'Supply Chain Reaction', 'Operate four ×2 shipping routes', 'ship', matchedRoutes, 4),
  badge('Megastructures', 'Flame', 'Some Assembly Required', 'Commission the Stellar Engine', 'fuel', s => s.civilization.stages.engine, 3),
  badge('Megastructures', 'Infinity', 'Landlord of Everything', 'Finish Artificial Universes', 'dna', s => s.civilization.stages.universes, 3),
  null, // Return for Deposit is now the first Bottle Rocket tier.
  badge('Backyard', 'Monitor', 'Y2K Compliant', 'Run both editions of Rocket Simulator', 'xp', s => s.rockets.sim && s.rockets.sim2),
  badge('Backyard', 'Wrench', 'Some Parts Included', 'Buy 10 Workshop levels', 'scrap', s => sum(s.workshop), 10),
  badge('Operations', 'Radio', 'Is This Thing On?', 'Respond to a random event', 'ambition', s => s.dispatch.answered),
  badge('Operations', 'Headphones', 'Please Hold', 'Handle 25 events in one run', 'data', s => s.dispatch.answered, 25),
  badge('Operations', 'ClipboardCheck', 'Paper Trail', 'Claim every contract', 'dolans', s => completed(s.dispatch.status, contracts), Object.keys(contracts).length),
  badge('Operations', 'Store', 'Frequent Buyer', 'Complete 20 trades in one run', 'dolans', s => s.trades, 20),
  badge('Industry', 'Construction', 'Zoning Violation', 'Own 100 buildings', 'metal', totalBuildings, 100),
  badge('Industry', 'Users', 'All Hands', 'Recruit 500 helpers', 'xp', s => s.workers, 500),
  badge('Megastructures', 'ArrowUpFromLine', 'Going Up', 'Commission the Space Elevator', 'metal', s => s.civilization.stages.elevator, 3),
  badge('Exploration', 'Satellite', 'Rush Hour', 'Have all three expeditions in flight at once', 'ship', s => completed(s.away, missions), 3),
  badge('Exploration', 'Compass', 'Out of Office', 'Complete 100 expeditions', 'minerals', s => s.trips, 100),
  badge('Exploration', 'Map', 'Here Be Planets', 'Survey every star system', 'data', s => s.galaxy.surveyed, systemLimit),
  badge('Megastructures', 'CircleDot', 'Put a Ring on It', 'Commission the Orbital Ring', 'ship', s => s.civilization.stages.ring, 3),
  badge('Colonization', 'Globe', 'Local Group', 'Settle 10 planets in the Atlas', 'biomass', galaxyCount, 10),
  badge('Colonization', 'Building2', 'Metropolis', 'Grow a population of one million', 'water', s => s.population, 1e6),
  badge('Colonization', 'GitFork', 'Four Possible Futures', 'Adopt all four civilization paths in one run', 'dna', s => Object.keys(s.civilization.paths).length, 4),
  badge('Operations', 'GraduationCap', 'No More Homework', 'Complete every Research upgrade', 'xp', s => completed(s.tech, upgrades), Object.keys(upgrades).length),
  badge('Megastructures', 'Eclipse', 'Lights Out', 'Enclose a star in a Dyson Sphere', 'data', s => s.civilization.stages.sphere, 3),
  badge('Frontier', 'PhoneCall', 'Collect Call', 'Welcome the first Frontier expedition home', 'data', s => s.frontier.history.length),
  badge('Frontier', 'KeyRound', 'Check Your Pockets', 'Recover Paul’s keys in Lost & Found', 'ship', s => s.frontier.history.length, 5),
  badge('Frontier', 'Mail', 'You’ve Got Mail', 'Complete Return to Sender', 'fuel', s => s.frontier.history.length, 6),
  badge('Frontier', 'Copy', 'Paul, Paul, Paul & Paul', 'Bring back The Other Pauls', 'dna', s => s.frontier.history.length, 7),
  badge('Frontier', 'Hourglass', 'Where It All Began', 'Finish every Frontier expedition', 'ambition', s => s.frontier.history.length, expeditions.length),
]
export const badges = { ...original }
export const ownership = {}
const tiers = [[25, 2], [50, 3], [100, 5], [250, 6], [500, 8], [1000, 10]]
for (const [group, items] of Object.entries({ ...markets, worlds })) {
  const tracks = ownership[group] = {}
  for (const [id, item] of Object.entries(items)) {
    const output = item.output || item.boost || item.storage
    const resource = output ? Object.keys(output)[0] : item.housing ? 'food' : 'dolans'
    const ids = tiers.map(([target, percent]) => {
      const key = group === 'rockets' && id === 'bottle' && target === 25 ? 16 : `${group}:${id}:${target}`
      const name = key === 16 ? 'Return for Deposit' : `${item.name} ×${target.toLocaleString('en-US')}`
      badges[key] = { name, resource, target, percent }
      return key
    })
    tracks[id] = { item, resource, ids }
  }
}
export const badgeCount = Object.keys(badges).length
export function achievements(s, restoring = false) {
  const before = s.awards.length
  if (before === badgeCount) return false
  const earned = new Set(s.awards)
  function grant(id) {
    const { name, percent, resource } = badges[id]
    s.awards.push(id)
    log(s, `${name} · +${percent}% ${resources[resource][0]} production`, 'gold')
  }
  for (let i = 0; i < original.length; i++) {
    const goal = original[i]
    if (goal && !earned.has(i) && goal.count(s) >= goal.target) grant(i)
  }
  for (const group in ownership) {
    for (const id in ownership[group]) {
      const { ids } = ownership[group][id]
      let n = s[group][id]
      // Older prestige saves may have cleared inventory before new tiers were added.
      if (restoring) {
        for (const key of ids) if (earned.has(key)) n = Math.max(n, badges[key].target)
      }
      for (const key of ids) {
        if (n < badges[key].target) break
        if (!earned.has(key)) grant(key)
      }
    }
  }
  return s.awards.length !== before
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
  if (id === 'refiners' && s.tech.cracking) return { oil: 1 }
  if (id === 'biologists') {
    if (s.tech.silicon) return { metal: 2 }
    if (s.tech.skin) return { food: 1, water: 2 }
  }
  return jobs[id].input
}
export function growthCost(s) {
  return { food: s.tech.skin ? 10 : 20, water: s.tech.filtration ? 10 : 20 }
}

// Derived values are recomputed after purchases, not stored in a save.
export function economy(s) {
  const cap = {}, mult = {}, passive = counts(resources)
  const bonus = 1 + s.prestige
  const awardBonus = counts(resources)
  for (const id of s.awards) {
    const { resource, percent } = badges[id]
    awardBonus[resource] += percent
  }
  for (const k of resourceKeys) {
    cap[k] = resources[k][3] ?? Infinity
    mult[k] = bonus * (1 + awardBonus[k] / 100)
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
  applyInvestments(s, mult)
  applyFrontier(s, passive, mult)
  for (const k of resourceKeys) passive[k] *= mult[k]
  const base = { ...passive }
  const land = area * (1 + s.tech.radiation) - used
  const e = { cap, mult, awardBonus, passive, base, capacity, land, labor: s.tech.limbs ? 10 : 1, housing: s.tech.liquid ? Infinity : housing, pending: pendingResearch(s) }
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
    credit(s, rare, Math.min(e.cap[rare] - s.stock[rare], count))
  }
}
export function salvageCost(s, key) {
  return salvage[key].amount * (s.tech.sorting ? 0.8 : 1)
}
export function salvageLimit(s, e, key) {
  const { component } = salvage[key]
  return Math.floor(Math.min(s.stock[key] / salvageCost(s, key), e.cap[component] - s.stock[component]))
}
export function recycle(s, e, key, n) {
  const { component } = salvage[key]
  if (!Number.isInteger(n) || n < 1 || n > salvageLimit(s, e, key)) return false
  pay(s, { [key]: salvageCost(s, key) }, n)
  credit(s, component, n)
  return true
}
const clickTech = { ambition: 'charts', dolans: 'overtime', scrap: 'magnet', bottles: 'magnet' }
export function clickYield(s, e, k) {
  const base = (k === 'dolans' ? careers[s.career][1] : 1) * e.mult[k] + e.base[k] * 0.1
  return s.tech[clickTech[k]] ? 2 * base : base
}
export function gather(s, e, k) {
  if (!resources[k]?.[2] || s.phase < resources[k][1]) return 0
  const amount = Math.min(e.cap[k] - s.stock[k], clickYield(s, e, k))
  if (amount <= 0) return 0
  credit(s, k, amount)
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
  // Once the Sphere supplies power, even the thousandth unit fits mature depots.
  const factor = s.civilization.stages.sphere === 3 ? (group === 'workshop' ? 1.006 : 1.01)
    : group === 'workshop' ? 2 : group === 'rockets' ? 1.15 : 1.12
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
  if (!s[group][id]) markUnlock(s, item.name)
  s[group][id] += n
  if (group === 'rockets') s.launches += n
  log(s, group === 'workshop' ? `${item.name} upgraded to level ${s[group][id]}.` : `Built ${n} × ${item.name}.`, 'good')
  return true
}
export function learn(s, id) {
  const item = research[id]
  if (s.tech[id] || !unlocked(s, item) || missingRequirement(s, id) || !pay(s, researchCost(s, id))) return false
  s.tech[id] = 1
  s.metrics.affordableAt[id] ??= s.time
  s.metrics.learnedAt[id] = s.time
  markUnlock(s, item.name)
  log(s, `${item.name} complete.`, 'good')
  if (id === gates[s.phase]) {
    s.phase++
    s.metrics.phaseAt[s.phase] = s.time
    if (s.phase === 2) credit(s, 'ship', 3)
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
export const flightTime = (s, m) => m.duration * (s.tech.trajectories ? 0.8 : 1)
export const expeditionMinerals = (s, m) => m.minerals * (s.tech.cores ? 1.5 : 1)
export const expeditionDNA = (s, m) => m.dna * (s.tech.sterile ? 2 : 1)
export function depart(s, id) {
  const m = missions[id]
  if (s.phase < 2 || s.away[id] || idle(s) < m.crew || s.stock.ship < m.ships) return false
  return launch(s, id)
}
function launch(s, id) {
  const m = missions[id]
  pay(s, { ship: m.ships })
  s.away[id] = s.time + flightTime(s, m)
  log(s, `${m.name} departed.`)
  return true
}
function arrivals(s, e) {
  for (const id in missions) {
    if (!s.away[id] || s.time < s.away[id]) continue
    const m = missions[id]
    s.away[id] = 0
    s.trips++
    const dna = expeditionDNA(s, m) * (Math.random() < rareChance(s) ? 5 : 1)
    const found = Math.min(expeditionMinerals(s, m), Math.floor(e.cap.minerals - s.stock.minerals))
    credit(s, 'minerals', found)
    credit(s, 'dna', dna)
    log(s, `${m.name} returned: +${found} exotics, +${dna} DNA.`, 'good')
  }
}
export function trade(s, e) {
  const offer = offers[s.trade]
  if (!offer) return false
  for (const k in offer.reward) if (s.stock[k] + offer.reward[k] > e.cap[k]) return false
  if (!pay(s, offer.cost)) return false
  for (const key in offer.reward) credit(s, key, offer.reward[key])
  s.trades++
  s.trade = -1
  log(s, 'Trade complete.', 'good')
  return true
}

// Only explicitly managed jobs can give up workers for a launch. Manual assignments stay put.
export function automate(s, e) {
  const initial = e, workers = s.workers
  let launched = false
  const { orders, reserve, jobs: targets, hire, repeat } = s.automation
  for (const { group, id, target } of orders) {
    if (s[group][id] >= target) continue
    if (group === 'tech') {
      if (!affordable(s, researchCost(s, id), 1, reserve) || !learn(s, id)) continue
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
    launched = true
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
  const rewarded = (initial !== e || s.workers !== workers || launched) && achievements(s)
  return changed || rewarded ? economy(s) : e
}

// Integrate to the next full/empty buffer, mission return or scheduled order, not individual ticks.
export function advance(s, elapsed, e = economy(s), offline = false) {
  if (elapsed <= 0) return e
  const end = s.time + Math.min(elapsed, offlineLimit)
  const shiftEnd = s.lastAction + activeWindow
  let cycle = s.automation.enabled ? nextCycle(s) : Infinity
  let construction = nextConstruction(s)
  while (s.time < end) {
    const { rate, activity } = flow(s, e)
    // Only resource flow slows on the night shift. Flights, construction and
    // automation keep their real schedules, even across a save or a sleeping tab.
    const working = s.time < shiftEnd
    const efficiency = working ? 1 : idleEfficiency(s)
    let next = Math.min(end, cycle, construction, working ? shiftEnd : Infinity)
    for (const id in s.away) if (s.away[id]) next = Math.min(next, s.away[id])
    let boundary = null
    for (const k of resourceKeys) {
      if (!rate[k]) continue
      const dt = (rate[k] < 0 ? -s.stock[k] : e.cap[k] - s.stock[k]) / (rate[k] * efficiency)
      if (s.time + dt < next) {
        next = s.time + dt
        boundary = k
      }
    }
    const seconds = next - s.time, dt = seconds * efficiency
    recordInterval(s, e, rate, seconds, efficiency, offline)
    advanceConstruction(s, seconds)
    // Flow is net. Add back inputs consumed by working converters for gross totals.
    for (const id of converters) {
      if (!activity[id]) continue
      const input = jobInput(s, id), units = activity[id] * dt
      add(s.metrics.spent, input, units)
      add(s.metrics.produced, input, units)
    }
    for (const k of resourceKeys) {
      if (!rate[k]) continue
      const change = dt * rate[k]
      s.metrics.produced[k] += change
      s.stock[k] = Math.min(e.cap[k], Math.max(0, s.stock[k] + change))
    }
    if (boundary) s.stock[boundary] = rate[boundary] > 0 ? e.cap[boundary] : 0
    for (const k of ['scrap', 'bottles']) {
      const used = activity.sellers + (k === 'scrap' ? 2 * activity.smelters : 0)
      loot(s, e, k, Math.max(0, rate[k] + used) * dt)
    }
    s.time = next
    const trips = s.trips
    arrivals(s, e)
    if (s.trips !== trips && achievements(s)) e = economy(s)
    const ordersDue = next === cycle
    if (ordersDue) {
      observeResearch(s, e.pending)
      e = automate(s, e)
      cycle += interval
    }
    if (next === construction && processConstruction(s)) {
      achievements(s)
      e = economy(s)
    }
    if (next === construction || ordersDue) construction = nextConstruction(s)
  }
  observeResearch(s, e.pending)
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
  next.tech.engineering = s.tech.engineering
  carryDispatch(s, next)
  next.motion = s.motion
  next.sound = s.sound
  log(next, `New run · ×${next.prestige + 1} production.`, 'gold')
  return next
}
