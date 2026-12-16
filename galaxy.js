import { add, log, markUnlock, pay, requireValue } from './model.js'

const stems = ['Var', 'Tal', 'Mer', 'Esh', 'Pel', 'Ost', 'Cal', 'Syr', 'Nim', 'Ves', 'Ith', 'Sol', 'Mir', 'Lyr', 'Cor', 'Ash', 'Fenn', 'Jun', 'Thal', 'Rin', 'Kes', 'Aer', 'Dov', 'Zen']
const endings = ['ion', 'a', 'us', 'ea', 'is', 'os', 'une', 'ara', 'en', 'alis']
const stars = ['Red dwarf', 'Amber dwarf', 'Yellow dwarf', 'White star']
const orbits = ['I', 'II', 'III', 'IV', 'V']
const atmospheres = ['Airless', 'Thin', 'Breathable', 'Dense', 'Corrosive']
// The crust sets the baseline for ore, water and crystalline deposits.
const crusts = {
  Iron: [120, 35, 60], Silicate: [80, 80, 75], Ice: [40, 130, 55],
  Carbon: [60, 65, 115], Basalt: [105, 45, 100],
}
const compositions = Object.keys(crusts)
export const systemLimit = stems.length
export const specialties = {
  mining: { name: 'Mining', cargo: 'copper', base: 20, product: 'minerals', preferred: 'circuits' },
  agriculture: { name: 'Agriculture', cargo: 'food', base: 25, product: 'biomass', preferred: 'copper' },
  research: { name: 'Research', cargo: 'data', base: 150000, product: 'dna', preferred: 'food' },
  manufacturing: { name: 'Manufacturing', cargo: 'circuits', base: 12, product: 'ship', preferred: 'data' },
}
export const shares = [25, 50, 75]
export const refitCost = { minerals: 75000, fuel: 5000 }

export function newGalaxy() {
  return { seed: Math.floor(Math.random() * 2 ** 32), surveyed: 0, colonies: {}, routes: {} }
}

// Each survey has an independent random stream. Only the seed and survey count need saving.
function generate(seed, index) {
  let state = seed ^ Math.imul(index, 0x9e3779b9)
  function roll(n) {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ state >>> 15, 1 | state)
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
    return Math.floor(((t ^ t >>> 14) >>> 0) / 2 ** 32 * n)
  }
  const name = stems[(seed + index * 7) % stems.length] + endings[roll(endings.length)]
  const star = roll(stars.length), size = 3 + roll(3)
  const temperate = Math.round((size - 1) * (0.25 + star / 6))
  const planets = []
  for (let i = 0; i < size; i++) {
    const distance = i - temperate
    const crust = distance >= 1 && roll(2) ? 'Ice' : compositions[roll(compositions.length)]
    const [ore, water, crystals] = crusts[crust].map(level => level + roll(51) - 25)
    const air = !distance ? 2 : roll(atmospheres.length)
    const gravity = (45 + roll(141)) / 100
    const stress = Math.round(35 * Math.abs(1 - gravity)) + 13 * Math.abs(distance)
    const drought = Math.ceil(Math.max(0, 65 - water) / 2)
    const habitability = Math.max(5, 100 - stress - [38, 18, 0, 22, 48][air] - drought)
    const land = 12 + Math.round(habitability / 4)
    const cost = { minerals: (130 - Math.floor(habitability / 2)) * 5000, ship: 10, fuel: Math.round(30 * gravity) * 1000 }
    const fertility = (habitability + water) / 160
    const science = (crystals + 100 - habitability) / 130
    const industry = (ore + crystals) / 160
    const output = {
      mining: { copper: specialties.mining.base * ore / 100, minerals: 1.6 * ore },
      agriculture: { food: specialties.agriculture.base * fertility, biomass: 7 * fertility },
      research: { data: specialties.research.base * science, dna: 4 * science },
      manufacturing: { circuits: specialties.manufacturing.base * industry, ship: 0.2 * industry / gravity },
    }
    // Remote farms collect DNA samples until colonists can grow food and biomass.
    const outpost = {
      mining: { minerals: output.mining.minerals / 2 },
      agriculture: { dna: fertility },
      research: { data: output.research.data / 2 },
      manufacturing: { ship: output.manufacturing.ship / 2 },
    }
    planets.push({ id: index * orbits.length + i, orbit: orbits[i], name: `${name} ${orbits[i]}`,
      gravity, crust, air: atmospheres[air], habitability, ore, water, crystals, land, cost, output, outpost })
  }
  return { name, star: stars[star], planets }
}

// Bounded, derived catalog shared by the map and economy, never part of mutable play state.
let catalogSeed, catalog
export function system(g, index) {
  if (!Number.isInteger(index) || index < 0 || index >= g.surveyed) return
  if (catalogSeed !== g.seed) {
    catalogSeed = g.seed
    catalog = []
  }
  return catalog[index] ??= generate(g.seed, index)
}
export function planet(g, id) {
  if (Number.isSafeInteger(id)) return system(g, Math.floor(id / orbits.length))?.planets[id % orbits.length]
}
// A planet is paid for once. Its saved specialty carries over at settlement.
export function canColonize(s) {
  return s.phase >= 3 || (s.phase === 2 && s.civilization.stages.ring >= 1)
}
export function galaxyCount(s) {
  return s.phase >= 3 ? Object.keys(s.galaxy.colonies).length : 0
}
export function surveyCost(g) {
  return { data: 2e7 * (g.surveyed + 1) ** 2, fuel: 5000 * (g.surveyed + 1) }
}
export function survey(s) {
  const g = s.galaxy
  if (s.phase < 2 || g.surveyed >= systemLimit || !pay(s, surveyCost(g))) return false
  g.surveyed++
  const found = system(g, g.surveyed - 1)
  log(s, `Charted ${found.name} · ${found.planets.length} planets.`, 'good')
  return true
}
function validRole(role) {
  return typeof role === 'string' && Object.hasOwn(specialties, role)
}
export function colonize(s, id, role) {
  const g = s.galaxy, site = planet(g, id)
  if (!canColonize(s) || !site || !validRole(role) || g.colonies[id] === role) return false
  const refit = !!g.colonies[id]
  if (!pay(s, refit ? refitCost : site.cost)) return false
  g.colonies[id] = role
  if (s.phase === 2 && !refit && Object.keys(g.colonies).length === 1) markUnlock(s, 'First planetary outpost')
  const action = refit ? 'Refitted' : s.phase === 2 ? 'Built an outpost on' : 'Settled'
  log(s, `${action} ${site.name} · ${specialties[role].name}.`, 'good')
  return true
}

function validRoute(g, from, to, share) {
  return Number.isInteger(from) && Number.isInteger(to) && from !== to &&
    Object.hasOwn(g.colonies, from) && Object.hasOwn(g.colonies, to) && shares.includes(share)
}
export function setRoute(s, from, to, share) {
  const g = s.galaxy, old = g.routes[from]
  if (s.phase < 3 || !validRoute(g, from, to, share) || (old?.to === to && old.share === share)) return false
  g.routes[from] = { to, share }
  if (s.metrics && s.metrics.firstRoute === null) {
    s.metrics.firstRoute = s.time
    markUnlock(s, 'First trade route')
  }
  log(s, `${planet(g, from).name} → ${planet(g, to).name} · shipping ${share}%.`, 'good')
  return true
}
export function removeRoute(s, from) {
  const g = s.galaxy
  if (s.phase < 3 || !Number.isInteger(from) || !Object.hasOwn(g.routes, from)) return false
  delete g.routes[from]
  log(s, `Stopped exports from ${planet(g, from).name}.`)
  return true
}

// Exports are reserved from native production before storage or multipliers. Imports
// feed only the receiving industry's secondary product, so cycles can't compound.
export function shipment(g, from, to, share) {
  const origin = g.colonies[from], destination = g.colonies[to]
  const { cargo, base } = specialties[origin], { product, preferred } = specialties[destination]
  const sent = planet(g, from).output[origin][cargo] * share / 100
  const bonus = cargo === preferred ? 2 : 1
  const made = planet(g, to).output[destination][product] * sent / base * bonus
  return { cargo, sent, product, made, bonus }
}
export function applyGalaxy(s, passive) {
  const g = s.galaxy
  let land = 0
  for (const id in g.colonies) {
    const site = planet(g, +id)
    if (s.phase === 2) {
      add(passive, site.outpost[g.colonies[id]], 1)
      continue
    }
    land += site.land
    add(passive, site.output[g.colonies[id]], 1)
    const lane = g.routes[id]
    if (lane) {
      const { cargo, sent, product, made } = shipment(g, +id, lane.to, lane.share)
      passive[cargo] -= sent
      passive[product] += made
    }
  }
  return land
}

function record(value, size) {
  return value != null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype &&
    (size == null || Object.keys(value).length === size)
}
export function loadGalaxy(raw, s) {
  requireValue(record(raw, 4))
  const { seed, surveyed, colonies, routes } = raw
  requireValue(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)
  requireValue(Number.isInteger(surveyed) && surveyed >= 0 && surveyed <= systemLimit && (!surveyed || s.phase >= 2))
  requireValue(record(colonies) && record(routes))
  const g = { seed, surveyed, colonies: {}, routes: {} }
  for (const id of Object.keys(colonies)) {
    requireValue(canColonize(s) && String(+id) === id && planet(g, +id) && validRole(colonies[id]))
    g.colonies[id] = colonies[id]
  }
  for (const id of Object.keys(routes)) {
    const lane = routes[id]
    requireValue(s.phase >= 3 && String(+id) === id && record(lane, 2) && validRoute(g, +id, lane.to, lane.share))
    g.routes[id] = { to: lane.to, share: lane.share }
  }
  return g
}
