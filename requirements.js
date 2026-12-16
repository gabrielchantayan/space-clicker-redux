import { galaxyCount, specialties } from './galaxy.js'
import { evolution } from './catalog.js'

export function matchedRoutes({ galaxy: g }) {
  let count = 0
  for (const from in g.routes) {
    const to = g.routes[from].to
    if (specialties[g.colonies[from]].cargo === specialties[g.colonies[to]].preferred) count++
  }
  return count
}

// The roadmap, purchase buttons and automatic orders use the same flight checks.
export const requirements = {
  travel: [
    { label: 'A Paul-O', page: 'Rockets', item: 'apollo', target: 1, count: s => s.rockets.apollo, hint: 'Put Paul in orbit. He signed the waiver.' },
    { label: 'A Paul-O 2 Electric Boogaloo', page: 'Rockets', item: 'boogaloo', target: 1, count: s => s.rockets.boogaloo, hint: 'Send the sequel to pick him up.' },
    { label: 'Orbital Freighters', page: 'Rockets', item: 'freighter', target: 3, count: s => s.rockets.freighter, hint: 'Build a supply fleet for interplanetary flights.' },
    { label: 'Space Elevator stages', page: 'Projects', project: 'elevator', target: 3, count: s => s.civilization.stages.elevator },
  ],
  settlement: [
    { label: 'Expeditions returned', page: 'Expeditions', target: 3, count: s => s.trips, hint: 'Free up crew and launch expeditions. Dry Docks replace spent ships.' },
    { label: 'Systems surveyed', page: 'Atlas', target: 2, count: s => s.galaxy.surveyed, hint: 'Survey two systems to unlock Extrasolar Settlement.' },
    { label: 'Orbital Ring stages', page: 'Projects', project: 'ring', target: 2, count: s => s.civilization.stages.ring },
  ],
  swarm: [
    { label: 'Atlas colonies', page: 'Atlas', target: 3, count: galaxyCount, hint: 'Settle a mine, a farm and a research colony on the map.' },
    { label: '×2 routes', page: 'Atlas', target: 2, count: matchedRoutes, hint: 'Ship copper to agriculture and food to research.' },
  ],
  beyond: [
    { label: 'Colonists', page: 'Colonies', target: 50, count: s => s.population, hint: 'Build a Habitat and a Water Pump, then grow your population.' },
  ],
}

const habitat = { label: 'Orbital Ring stages', page: 'Projects', project: 'ring', target: 3, count: s => s.civilization.stages.ring }
for (const id in evolution) (requirements[id] ??= []).unshift(habitat)

export function missingRequirement(s, id) {
  return requirements[id]?.find(goal => goal.count(s) < goal.target)
}
