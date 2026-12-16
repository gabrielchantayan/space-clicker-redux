import { research, upgrades } from './catalog.js'
import { log, pay } from './model.js'

export const investments = {
  engineering: { name: 'Engineering teams', icon: 'worker', phase: 1, cost: { dolans: 2e8, xp: 2e7 }, limit: 0.75, effect: 'Construction speed' },
  science: { name: 'Scientific breakthroughs', icon: 'lab', phase: 1, cost: { data: 5e8, ambition: 1e5 }, limit: 0.5, effect: 'Research cost discount' },
  infrastructure: { name: 'Orbital infrastructure', icon: 'satellite', phase: 2, cost: { metal: 1e5, minerals: 1e6 }, limit: 1.5, effect: 'Megastructure base production' },
  exploration: { name: 'Deep-space exploration', icon: 'ship', phase: 2, cost: { ship: 25, fuel: 5e4 }, limit: 0.5, effect: 'Chance of ×5 expedition DNA' },
  genetics: { name: 'Genetic archives', icon: 'dna', phase: 2, cost: { dna: 2000 }, limit: 1, effect: 'Food, Water & Biomass production after settlement' },
}

export function investmentCost(s, id) {
  const base = investments[id].cost, scale = 2 ** s.investments[id]
  if (scale === 1) return base
  const cost = {}
  for (const k in base) cost[k] = base[k] * scale
  return cost
}

export function invest(s, id) {
  if (typeof id !== 'string' || !Object.hasOwn(investments, id)) return false
  const item = investments[id]
  if (s.phase < item.phase || !pay(s, investmentCost(s, id))) return false
  s.investments[id]++
  log(s, `${item.name} funded to level ${s.investments[id]}.`, 'good')
  return true
}

// Four levels buy half the potential benefit. Further levels approach the limit without reaching it.
export function investmentBonus(s, id, extra = 0) {
  const level = s.investments[id] + extra
  return investments[id].limit * level / (4 + level)
}

export function rareChance(s, extra = 0) {
  return 0.2 + investmentBonus(s, 'exploration', extra)
}

// The roadmap, purchase buttons and automation all quote the same prices until the next breakthrough.
let scienceLevel, prices
export function researchCost(s, id) {
  const base = research[id].cost, level = s.investments.science
  if (!level || !Object.hasOwn(upgrades, id)) return base
  if (level !== scienceLevel) {
    scienceLevel = level
    prices = {}
  }
  if (prices[id]) return prices[id]
  const discount = investmentBonus(s, 'science'), cost = {}
  for (const k in base) cost[k] = Math.ceil(base[k] - base[k] * discount)
  prices[id] = cost
  return cost
}

export function applyInvestments(s, mult) {
  if (s.phase < 3 || !s.investments.genetics) return
  const factor = 1 + investmentBonus(s, 'genetics')
  mult.food *= factor
  mult.water *= factor
  mult.biomass *= factor
}
