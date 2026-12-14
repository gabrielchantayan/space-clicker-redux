import { evolution, projects } from './catalog.js'
import { add, counts, log, pay, requireValue } from './model.js'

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

export const structures = {
  elevator: {
    name: 'Space Elevator', icon: 'rocket', phase: 1, foundation: 'elevator',
    stages: [
      { name: 'Freight lifts', duration: 30, cost: { metal: 180000, fuel: 120000 }, output: { metal: 50, fuel: 50 } },
      { name: 'Counterweight station', duration: 60, cost: { metal: 300000, data: 5e8 }, output: { data: 5000 } },
      { name: 'Equatorial port', duration: 120, cost: { metal: 500000, fuel: 500000, dolans: 5e9 }, mult: { dolans: 5, data: 3 } },
    ],
  },
  ring: {
    name: 'Orbital Ring', icon: 'colony', phase: 2, foundation: 'ring',
    stages: [
      { name: 'Mass drivers', duration: 60, cost: { minerals: 2e6, ship: 150 }, output: { minerals: 100 } },
      { name: 'Assembly docks', duration: 120, cost: { minerals: 5e6, metal: 5e5, data: 2e10 }, output: { ship: 0.1 }, mult: { ship: 3 } },
      { name: 'Continuous habitat', duration: 300, cost: { minerals: 1e7, ship: 500, dna: 3000 }, output: { dna: 10 }, mult: { minerals: 4 } },
    ],
  },
  sphere: {
    name: 'Dyson Sphere', icon: 'satellite', phase: 3, foundation: 'swarm', prestige: 1,
    stages: [
      { name: 'Mirror lattice', duration: 120, cost: { minerals: 1.5e8, ship: 5000, data: 1e15 }, output: { dna: 10000, data: 1e6 } },
      { name: 'Solar collectors', duration: 300, cost: { minerals: 3e8, dna: 2e8, biomass: 1e7 }, mult: { ship: 10, minerals: 10 } },
      { name: 'Closed shell', duration: 600, cost: { minerals: 5e8, ship: 20000, data: 2e17 }, mult: { data: 10, dna: 5 } },
    ],
  },
  engine: {
    name: 'Stellar Engine', icon: 'fuel', phase: 3, requires: ['elevator', 'ring', 'sphere'], prestige: 2,
    stages: [
      { name: 'Starlifting array', duration: 300, cost: { minerals: 8e8, dna: 5e12 }, output: { ship: 10, biomass: 1e5 } },
      { name: 'Magnetic nozzle', duration: 600, cost: { ship: 80000, data: 1e18, biomass: 5e7 }, mult: { data: 10, biomass: 10 } },
      { name: 'Fusion drive', duration: 900, cost: { minerals: 1.2e9, dna: 5e13, data: 1e19 }, mult: { dna: 10, data: 10, ship: 10 } },
    ],
  },
  universes: {
    name: 'Artificial Universes', icon: 'telescope', phase: 3, requires: ['engine'], prestige: 4,
    stages: [
      { name: 'Vacuum chamber', duration: 600, cost: { minerals: 1.6e9, data: 1e20, dna: 5e14 }, output: { data: 5e7, dna: 5e5 } },
      { name: 'Seed universe', duration: 1200, cost: { biomass: 2e8, data: 1e21, dna: 2e15 }, mult: { data: 20, dna: 20 } },
      { name: 'Expanding multiverse', duration: 1800, cost: { ship: 2e5, data: 1e23, dna: 1e17 }, mult: { data: 100, minerals: 100, dna: 100, biomass: 100 } },
    ],
  },
}

export function newCivilization() {
  return { path: null, paths: {}, stages: counts(structures), building: {} }
}

function known(catalog, id) {
  return typeof id === 'string' && Object.hasOwn(catalog, id)
}

export function choosePath(s, id) {
  const c = s.civilization
  if (s.phase < 3 || !known(paths, id) || c.path === id) return false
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
  if (s.phase < 3 || !c.path || !known(paths[c.path].branches, id)) return false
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

// A stage is paid for once, then commissioned by the player. Elapsed game time
// includes offline progress; commissioning is the instant its bonuses take effect.
export function remaining(s, id) {
  const { stages, building } = s.civilization
  if (building[id] == null) return null
  return Math.max(0, building[id] + structures[id].stages[stages[id]].duration - s.time)
}

export function startStage(s, id) {
  const c = s.civilization
  if (!known(structures, id) || s.phase < structures[id].phase || prerequisite(s, id) || c.building[id] != null) return false
  const stage = structures[id].stages[c.stages[id]]
  if (!stage || !pay(s, stage.cost)) return false
  c.building[id] = s.time
  log(s, `Construction started: ${stage.name}.`)
  return true
}

export function commissionStage(s, id) {
  const c = s.civilization
  if (!known(structures, id) || remaining(s, id) !== 0) return false
  const item = structures[id], stage = item.stages[c.stages[id]]
  delete c.building[id]
  c.stages[id]++
  log(s, `${item.name}: ${stage.name} commissioned.`, 'gold')
  return true
}

function applyEffect(passive, mult, item) {
  if (item.output) add(passive, item.output, 1)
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
  for (const id in structures) {
    for (let i = 0; i < c.stages[id]; i++) applyEffect(passive, mult, structures[id].stages[i])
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

export function loadCivilization(raw, s) {
  const c = newCivilization()
  record(raw, c)
  record(raw.paths, paths)
  record(raw.stages, structures)
  record(raw.building, structures)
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
    if (Object.hasOwn(raw.building, id)) {
      const start = raw.building[id]
      requireValue(Number.isFinite(start) && start >= 0 && start <= s.time && c.stages[id] < structures[id].stages.length)
      c.building[id] = start
    }
    if (c.stages[id] || c.building[id] != null) requireValue(s.phase >= structures[id].phase && !prerequisite(s, id, c))
  }
  return c
}
