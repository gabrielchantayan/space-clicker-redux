import { interval, nextCycle } from './automation.js'
import { evolution, projects } from './catalog.js'
import { crewBonus, flightTime, idle } from './game.js'
import { investmentBonus } from './investments.js'
import { add, affordable, counts, log, markUnlock, pay, requireValue } from './model.js'
import { matchedRoutes } from './requirements.js'

function completedStages(s) {
  let total = 0
  for (const id in s.civilization.stages) total += s.civilization.stages[id]
  return total
}

export const paths = {
  biological: {
    name: 'Biological ascension', icon: 'dna', cost: { dna: 1500, biomass: 5000 },
    output: { biomass: 25 }, mult: { biomass: 3, dna: 2 },
    branches: {
      symbiosis: { name: 'Symbiotic gardens', icon: 'food', cost: { food: 50000, water: 50000, dna: 10000 }, mult: { food: 8, water: 8, biomass: 6 } },
      mutation: { name: 'Directed mutation', icon: 'dna', cost: { biomass: 250000, dna: 25000 }, output: { dna: 500 }, mult: { dna: 5 } },
    },
  },
  machine: {
    name: 'Machine consciousness', icon: 'circuits', cost: { data: 5e10, ship: 50 },
    output: { ship: 0.2 }, mult: { data: 4, ship: 4 },
    branches: {
      replication: { name: 'Replicator yards', icon: 'factory', cost: { metal: 5e5, ship: 500 }, output: { ship: 2 }, mult: { minerals: 8 } },
      quantum: { name: 'Quantum lattice', icon: 'data', cost: { minerals: 5e6, data: 1e11 }, output: { data: 1e6 }, mult: { data: 8, xp: 6 } },
    },
  },
  hive: {
    name: 'Hive mind', icon: 'worker', cost: { minerals: 5e5, dna: 1000 },
    mult: { food: 3, water: 3 },
    scaling: { targets: ['data', 'minerals'], rule: '+1% per colonist, up to +400%', factor: s => 1 + Math.min(s.population, 400) / 100 },
    branches: {
      brood: { name: 'Brood chambers', icon: 'biomass', cost: { biomass: 1e5, food: 1e5 }, output: { biomass: 250 }, mult: { biomass: 4, dna: 4 } },
      swarm: { name: 'Drone fleets', icon: 'ship', cost: { water: 1e5, ship: 250 }, output: { minerals: 1000 }, mult: { minerals: 4, ship: 6 } },
    },
  },
  synthetic: {
    name: 'Synthetic immortality', icon: 'sim', cost: { data: 2e10, dna: 3000 },
    output: { dna: 50 },
    scaling: { targets: ['dna', 'data'], rule: '+25% per commissioned stage', factor: s => 1 + completedStages(s) / 4 },
    branches: {
      shells: { name: 'Interchangeable bodies', icon: 'metal', cost: { metal: 4e5, dna: 2e4 }, mult: { ship: 5, minerals: 5, metal: 5 } },
      memory: { name: 'Ancestral memory', icon: 'book', cost: { data: 2e11, dna: 5e4 }, mult: { xp: 10, data: 4, dna: 4 } },
    },
  },
}

// Durations already promised to a player in a v1 save.
const originalTimes = {
  elevator: [30, 60, 120], ring: [60, 120, 300], sphere: [120, 300, 600],
  engine: [300, 600, 900], universes: [600, 1200, 1800],
}
const previousTimes = {
  elevator: [300, 900, 1800], ring: [900, 1800, 3600], sphere: [3600, 7200, 10800],
  engine: [14400, 21600, 28800], universes: [28800, 43200, 57600],
}
const hour = 3600
const previousHours = {
  elevator: [1, 3, 6], ring: [4, 8, 12], sphere: [12, 18, 24],
  engine: [18, 24, 30], universes: [24, 30, 36],
}
export const structures = {
  elevator: {
    name: 'Space Elevator', icon: 'rocket', phase: 1, foundation: 'elevator',
    rush: { metal: 150000, data: 1e8 }, supply: { ship: 25, fuel: 50000 },
    stages: [
      { name: 'Freight lifts', duration: hour / 2, cost: { metal: 180000, fuel: 120000 }, output: { metal: 50, fuel: 50 } },
      { name: 'Counterweight station', duration: hour, cost: { metal: 300000, data: 5e8 }, output: { data: 5000 } },
      { name: 'Equatorial port', duration: 1.5 * hour, cost: { metal: 500000, fuel: 500000, dolans: 5e9 }, mult: { dolans: 5, data: 3 } },
    ],
  },
  ring: {
    name: 'Orbital Ring', icon: 'colony', phase: 2, foundation: 'ring',
    rush: { minerals: 3e6, metal: 3e5, data: 5e10 }, supply: { ship: 100, fuel: 2e5 },
    stages: [
      { name: 'Mass drivers', duration: hour, cost: { minerals: 2e6, ship: 150 }, output: { minerals: 100 } },
      { name: 'Assembly docks', duration: 2 * hour, cost: { minerals: 5e6, metal: 5e5, data: 2e10 }, output: { ship: 0.1 }, mult: { ship: 3 } },
      { name: 'Continuous habitat', duration: 3 * hour, cost: { minerals: 1e7, ship: 500, dna: 3000 }, output: { dna: 10 }, mult: { minerals: 4 } },
    ],
  },
  sphere: {
    name: 'Dyson Sphere', icon: 'satellite', phase: 3, foundation: 'swarm', prestige: 1,
    rush: { minerals: 1e8, metal: 1e6, data: 1e15 }, supply: { ship: 2500, fuel: 1e6 },
    stages: [
      { name: 'Mirror lattice', duration: 4 * hour, cost: { minerals: 1.5e8, ship: 5000, data: 1e15 }, output: { dna: 10000, data: 1e6 } },
      { name: 'Solar collectors', duration: 6 * hour, cost: { minerals: 3e8, dna: 2e8, biomass: 1e7 }, mult: { ship: 10, minerals: 10 } },
      { name: 'Closed shell', duration: 8 * hour, cost: { minerals: 5e8, ship: 20000, data: 2e17 }, mult: { data: 10, dna: 5 } },
    ],
  },
  engine: {
    name: 'Stellar Engine', icon: 'fuel', phase: 3, requires: ['elevator', 'ring', 'sphere'], prestige: 2,
    rush: { minerals: 3e8, metal: 2e6, data: 1e18 }, supply: { ship: 10000, fuel: 2e6 },
    stages: [
      { name: 'Starlifting array', duration: 9 * hour, cost: { minerals: 8e8, dna: 5e12 }, output: { ship: 10, biomass: 1e5 } },
      { name: 'Magnetic nozzle', duration: 12 * hour, cost: { ship: 80000, data: 1e18, biomass: 5e7 }, mult: { data: 10, biomass: 10 } },
      { name: 'Fusion drive', duration: 15 * hour, cost: { minerals: 1.2e9, dna: 5e13, data: 1e19 }, mult: { dna: 10, data: 10, ship: 10 } },
    ],
  },
  universes: {
    name: 'Artificial Universes', icon: 'telescope', phase: 3, requires: ['engine'], prestige: 4,
    rush: { minerals: 6e8, metal: 4e6, data: 1e20 }, supply: { ship: 50000, fuel: 4e6 },
    stages: [
      { name: 'Vacuum chamber', duration: 18 * hour, cost: { minerals: 1.6e9, data: 1e20, dna: 5e14 }, output: { data: 5e7, dna: 5e5 } },
      { name: 'Seed universe', duration: 24 * hour, cost: { biomass: 2e8, data: 1e21, dna: 2e15 }, mult: { data: 20, dna: 20 } },
      { name: 'Expanding multiverse', duration: 30 * hour, cost: { ship: 2e5, data: 1e23, dna: 1e17 }, mult: { data: 100, minerals: 100, dna: 100, biomass: 100 } },
    ],
  },
}

export function newCivilization() {
  return { path: null, paths: {}, stages: counts(structures), building: {}, queue: {}, crew: 0 }
}

function known(catalog, id) {
  return typeof id === 'string' && Object.hasOwn(catalog, id)
}

export function choosePath(s, id) {
  const c = s.civilization
  if (s.phase < 3 || c.stages.ring < 3 || !known(paths, id) || c.path === id) return false
  if (!c.paths[id]) {
    if (!pay(s, paths[id].cost)) return false
    c.paths[id] = { active: null, learned: [] }
  }
  c.path = id
  log(s, `Adopted ${paths[id].name}.`, 'good')
  return true
}

export function chooseBranch(s, id) {
  const c = s.civilization
  if (s.phase < 3 || c.stages.ring < 3 || !c.path || !known(paths[c.path].branches, id)) return false
  const path = c.paths[c.path], branch = paths[c.path].branches[id]
  if (path.active === id) return false
  if (!path.learned.includes(id)) {
    if (!pay(s, branch.cost)) return false
    path.learned.push(id)
  }
  path.active = id
  log(s, `Activated ${branch.name}.`, 'good')
  return true
}

export function prerequisite(s, id, c = s.civilization) {
  const { foundation, requires } = structures[id]
  if (foundation && !s.tech[foundation]) return projects[foundation].name
  if (requires) {
    for (const key of requires) {
      if (c.stages[key] < structures[key].stages.length) return `completed ${structures[key].name}`
    }
  }
  if (id === 'engine' && !s.tech.beyond) return evolution.beyond.name
  return null
}

// Freight booked at groundbreaking stays on the manifest after a route is edited.
export function buildDuration(s, stage) {
  return stage.duration * (10 - Math.min(5, matchedRoutes(s))) / 10
}

export function assignCrew(s, delta) {
  const c = s.civilization
  const n = Math.max(-c.crew, Math.min(delta, idle(s)))
  if (s.phase < 1 || !Number.isSafeInteger(n) || !n) return false
  c.crew += n
  return true
}

export const crewSpeed = s => crewBonus(s.civilization.crew) / 2
export const prestigeSpeed = s => 0.5 * s.prestige / (5 + s.prestige)
export const constructionSpeed = s => 1 + crewSpeed(s) + prestigeSpeed(s) + 0.2 * s.tech.engineering + investmentBonus(s, 'engineering')

// Ring construction can begin before routes unlock. Better freight speeds up
// future work without erasing progress or counting the booked discount twice.
function workRate(s, id, build) {
  const speed = constructionSpeed(s)
  if (id !== 'ring' || s.civilization.stages.ring !== 2) return speed
  return speed * Math.max(1, build.duration / buildDuration(s, structures.ring.stages[2]))
}

export const rushFraction = 0.25
export const supplyFraction = 0.15
const convoy = { duration: 600 }
export const supplyTime = s => flightTime(s, convoy)

export function constructionProgress(s, id) {
  const build = s.civilization.building[id]
  return build ? build.work / build.duration : 0
}

// Work is measured in base seconds. The ETA includes cargo, never before arrival.
export function remaining(s, id) {
  const build = s.civilization.building[id]
  if (!build) return null
  const speed = workRate(s, id, build)
  const left = (build.duration - build.work) / speed
  if (!build.arrival) return left
  return Math.min(left, Math.max(build.arrival - s.time, left - build.duration * supplyFraction / speed))
}

function construction(start, duration, work = 0) {
  return { start, duration, work, rushed: false, supplied: false, arrival: 0 }
}

export function startStage(s, id) {
  const c = s.civilization
  if (!known(structures, id) || s.phase < structures[id].phase || prerequisite(s, id) || c.building[id] != null) return false
  const stage = structures[id].stages[c.stages[id]]
  if (!stage || !pay(s, stage.cost)) return false
  c.building[id] = construction(s.time, buildDuration(s, stage))
  log(s, `Construction started: ${stage.name}.`)
  return true
}

function credit(build, fraction) {
  const amount = Math.min(build.duration - build.work, build.duration * fraction)
  build.work += amount
  return amount
}

export function expedite(s, id) {
  const build = s.civilization.building[id]
  if (!known(structures, id) || !build || build.rushed || build.arrival || build.work >= build.duration) return false
  if (!pay(s, structures[id].rush)) return false
  build.rushed = true
  s.metrics.acceleration.rushes++
  s.metrics.acceleration.rushSeconds += credit(build, rushFraction)
  log(s, `Expedited construction: ${structures[id].name}.`, 'good')
  return true
}

export function sendSupplies(s, id) {
  const build = s.civilization.building[id]
  if (s.phase < 2 || !known(structures, id) || !build || build.arrival || build.supplied) return false
  const travel = supplyTime(s)
  if (remaining(s, id) <= travel || !pay(s, structures[id].supply)) return false
  build.arrival = s.time + travel
  s.metrics.acceleration.supplies++
  log(s, `Supply expedition departed for ${structures[id].name}.`)
  return true
}

export function commissionStage(s, id) {
  const c = s.civilization, build = c.building[id]
  if (!known(structures, id) || !build || build.work < build.duration) return false
  const item = structures[id], stage = item.stages[c.stages[id]]
  delete c.building[id]
  c.stages[id]++
  if (c.stages[id] === item.stages.length) {
    delete c.queue[id]
    s.metrics.stages[id] = s.time
  }
  markUnlock(s, `${item.name} · ${stage.name}`)
  log(s, `${item.name}: ${stage.name} commissioned.`, 'gold')
  return true
}

export function toggleQueue(s, id) {
  const c = s.civilization
  if (!known(structures, id) || s.phase < structures[id].phase || prerequisite(s, id) || !structures[id].stages[c.stages[id]]) return false
  if (c.queue[id]) delete c.queue[id]
  else c.queue[id] = true
  return true
}

// Only queues waiting on materials poll on the minute. Manual deadlines are
// events too, so a ready stage stops accruing work and waiting-time metrics.
export function nextConstruction(s) {
  const { building, queue } = s.civilization
  let next = Infinity
  for (const id in building) {
    const build = building[id]
    if (build.work === build.duration && !queue[id]) continue
    next = Math.min(next, build.arrival || Infinity, s.time + (build.duration - build.work) / workRate(s, id, build))
  }
  for (const id in queue) if (!building[id]) return Math.min(next, nextCycle(s))
  return next
}

export function advanceConstruction(s, seconds) {
  const { building } = s.civilization
  for (const id in building) {
    const build = building[id], left = build.duration - build.work
    if (!left) continue
    const speed = workRate(s, id, build), crew = crewSpeed(s)
    const eta = left / speed, dt = Math.min(seconds, eta)
    // Match the absolute event clock even if adding an ETA to a long-running
    // save rounds down. Allow for small integration errors across boundaries.
    if (s.time + seconds >= s.time + eta || eta - dt <= 1e-7) {
      build.work = build.duration
      build.arrival = 0
    } else build.work += dt * speed
    s.metrics.acceleration.crewSeconds += dt * crew
    s.metrics.acceleration.bonusSeconds += dt * (speed - (1 + crew))
  }
}

// Restore may find an overdue queued build but must not poll unrelated queues.
export function processConstruction(s, poll = true) {
  const c = s.civilization
  let changed = false
  for (const id in c.building) {
    const build = c.building[id]
    if (!build.arrival || build.arrival > s.time) continue
    build.arrival = 0
    build.supplied = true
    s.metrics.acceleration.supplySeconds += credit(build, supplyFraction)
    log(s, `Supplies delivered to ${structures[id].name}.`, 'good')
  }
  for (const id in c.queue) {
    if (c.building[id]) {
      if (!commissionStage(s, id)) continue
      changed = true
    } else if (!poll || s.time % interval !== 0) continue
    const stage = structures[id].stages[c.stages[id]]
    if (stage && affordable(s, stage.cost, 1, s.automation.reserve)) startStage(s, id)
  }
  return changed
}

function applyEffect(passive, mult, item, outputScale = 1) {
  if (item.output) add(passive, item.output, outputScale)
  for (const k in item.mult) mult[k] *= item.mult[k]
}

export function applyCivilization(s, passive, mult) {
  const c = s.civilization
  if (c.path) {
    const path = paths[c.path], { active } = c.paths[c.path]
    applyEffect(passive, mult, path)
    if (path.scaling) {
      const scale = path.scaling.factor(s)
      for (const k of path.scaling.targets) mult[k] *= scale
    }
    if (active) applyEffect(passive, mult, path.branches[active])
  }
  const outputScale = 1 + investmentBonus(s, 'infrastructure')
  for (const id in structures) {
    for (let i = 0; i < c.stages[id]; i++) applyEffect(passive, mult, structures[id].stages[i], outputScale)
  }
}

export function civilizationPrestige(s) {
  let gain = 0
  for (const id in structures) {
    const item = structures[id]
    if (item.prestige && s.civilization.stages[id] === item.stages.length) gain += item.prestige
  }
  return gain
}

function record(value, keys) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value))
  for (const id of Object.keys(value)) requireValue(Object.hasOwn(keys, id))
}

function loadBuild(raw, s, id, n) {
  const stage = structures[id].stages[n], legacy = originalTimes[id][n]
  const build = typeof raw === 'number' ? { start: raw, duration: legacy } : raw
  record(build, construction(0, 0))
  const savedWork = Object.hasOwn(build, 'work')
  if (!savedWork) record(build, { start: 0, duration: 0 })
  const { start, duration, work, rushed, supplied, arrival } = build
  requireValue(stage && Number.isFinite(start) && start >= 0 && start <= s.time && Number.isInteger(duration))
  const valid = base => {
    const tenths = duration * 10 / base
    return Number.isInteger(tenths) && tenths >= 5 && tenths <= 10
  }
  const previous = previousHours[id][n] * hour
  if (!savedWork && valid(previous)) {
    // Apply the same freight discount to the shorter schedule and credit
    // elapsed seconds, not the fraction of the former stage that elapsed.
    const promised = Math.min(duration, stage.duration * duration / previous)
    return construction(start, promised, Math.min(promised, s.time - start))
  }
  requireValue(duration === legacy || valid(previousTimes[id][n]) || valid(stage.duration))
  if (!savedWork) return construction(start, duration, Math.min(duration, s.time - start))
  requireValue(Number.isFinite(work) && work >= 0 && work <= duration)
  requireValue(typeof rushed === 'boolean' && typeof supplied === 'boolean')
  requireValue(!rushed || work >= duration * rushFraction)
  requireValue(!supplied || (s.phase >= 2 && work >= duration * supplyFraction))
  requireValue(arrival === 0 || (s.phase >= 2 && !supplied && work < duration &&
    Number.isFinite(arrival) && arrival > s.time && arrival <= s.time + convoy.duration && arrival >= start + supplyTime(s)))
  return { start, duration, work, rushed, supplied, arrival }
}

export function loadCivilization(raw, s) {
  const c = newCivilization()
  record(raw, c)
  record(raw.paths, paths)
  record(raw.stages, structures)
  record(raw.building, structures)
  if (raw.queue !== undefined) record(raw.queue, structures)
  if (raw.crew !== undefined) {
    requireValue(Number.isSafeInteger(raw.crew) && raw.crew >= 0 && raw.crew <= idle(s) + s.civilization.crew)
    requireValue(!raw.crew || s.phase >= 1)
    c.crew = raw.crew
  }
  for (const id of Object.keys(raw.paths)) {
    const entry = raw.paths[id], branches = paths[id].branches
    record(entry, { active: null, learned: null })
    const { active, learned } = entry
    requireValue(s.phase >= 3 && Array.isArray(learned) && learned.length <= Object.keys(branches).length)
    requireValue(learned.every(key => known(branches, key)) && new Set(learned).size === learned.length)
    requireValue(learned.length ? learned.includes(active) : active === null)
    c.paths[id] = { active, learned: [...learned] }
  }
  requireValue(Object.keys(c.paths).length ? known(c.paths, raw.path) : raw.path === null)
  c.path = raw.path
  for (const id in structures) {
    const n = raw.stages[id]
    requireValue(Number.isSafeInteger(n) && n >= 0 && n <= structures[id].stages.length)
    c.stages[id] = n
  }
  for (const id in structures) {
    if (Object.hasOwn(raw.building, id)) c.building[id] = loadBuild(raw.building[id], s, id, c.stages[id])
    if (raw.queue && Object.hasOwn(raw.queue, id)) {
      requireValue(raw.queue[id] === true && c.stages[id] < structures[id].stages.length)
      c.queue[id] = true
    }
    if (c.stages[id] || c.building[id] || c.queue[id]) requireValue(s.phase >= structures[id].phase && !prerequisite(s, id, c))
  }
  return c
}
