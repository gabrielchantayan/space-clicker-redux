import { rockets } from './catalog.js'
import { structures } from './civilization.js'
import { galaxyCount, specialties, system, systemLimit } from './galaxy.js'
import { affordable, log, markUnlock, pay, requireValue } from './model.js'
import { matchedRoutes } from './requirements.js'

const hour = 3600
const circuit = ['mining', 'agriculture', 'research', 'manufacturing']

function relay(g, from, destination) {
  const lane = g.routes[from]
  if (lane?.share >= 50 && g.colonies[lane.to] === destination) return lane.to
}

// Start only at mines. A closed four-stop loop counts once, not once per port;
// a feeder into someone else's loop doesn't count at all.
function loops({ galaxy: g }) {
  let count = 0
  for (const id in g.routes) {
    if (g.colonies[id] !== 'mining') continue
    let stop = +id
    for (let i = 1; i <= circuit.length && stop != null; i++) {
      stop = relay(g, stop, circuit[i % circuit.length])
    }
    if (stop === +id) count++
  }
  return count
}

function route(origin, target) {
  const destination = circuit[(circuit.indexOf(origin) + 1) % circuit.length]
  return {
    page: 'Atlas', label: `${specialties[origin].name} → ${specialties[destination].name} · 50%+`, target,
    count({ galaxy: g }) {
      let n = 0
      for (const id in g.routes) {
        if (g.colonies[id] === origin && relay(g, id, destination) != null) n++
      }
      return n
    },
    minColonies: target + 1,
  }
}

const ring = target => ({ page: 'Atlas', label: 'Closed ×2 loops', target, count: loops, minColonies: target * circuit.length })
const people = target => ({ page: 'Colonies', label: 'Colonists', target, count: s => s.population })
const fleet = (id, target) => ({ page: 'Rockets', item: id, label: rockets[id].name, target, count: s => s.rockets[id] })
const settledSystems = target => ({
  page: 'Atlas', label: 'Fully settled systems', target,
  count({ galaxy: g }) {
    let n = 0
    for (let i = 0; i < g.surveyed; i++) if (system(g, i).planets.every(p => g.colonies[p.id])) n++
    return n
  },
})
const interstellar = target => ({
  page: 'Atlas', label: 'Systems exporting to another star · 50%+', target, minColonies: target,
  count({ galaxy: g }) {
    let n = 0
    for (let i = 0; i < g.surveyed; i++) {
      const ports = system(g, i).planets
      if (ports.some(p => {
        const lane = g.routes[p.id]
        return lane?.share >= 50 && !ports.some(other => other.id === lane.to)
      })) n++
    }
    return n
  },
})
const branches = target => ({
  page: 'Evolution', label: 'Civilization branches developed', target,
  count: s => Object.values(s.civilization.paths).reduce((n, path) => n + path.learned.length, 0),
})

// Express spends data on a shortcut; convoys carry more home for the next run.
function charters(hours, prestige, express, convoy) {
  return [
    { name: 'Express', icon: 'ship', hours: hours * 3 / 4, prestige, cost: express, mult: { data: 2, ship: 2 } },
    { name: 'Convoy', icon: 'colony', hours, prestige: prestige + 1, cost: convoy, mult: { dna: 2, food: 2, water: 2 } },
  ]
}

export const expeditions = [
  {
    name: 'A Paul-O 3: Wrong Number',
    brief: 'A collect call from another universe. It’s Paul. We sent him to the Moon in 1969 and apparently he missed his exit.',
    report: 'We got his coordinates. The roaming charges are now a gas giant.',
    needs: [people(5000), fleet('apollo', 25), route('research', 2)],
    charters: charters(12, 1, { data: 8e22, ship: 2e5 }, { dna: 5e16, biomass: 2e8 }),
    assists: [
      { name: 'Patch Paul through', icon: 'circuits', need: route('manufacturing', 2), cost: { minerals: 1e9 } },
      { name: 'Deploy the sequels', icon: 'rocket', need: fleet('boogaloo', 25), cost: { ship: 1e5 } },
    ],
  },
  {
    name: 'Planet of the Crêpes',
    brief: 'Paul’s emergency rations expired three Big Bangs ago. Get breakfast through a wormhole without scrambling the eggs.',
    report: 'One small stack for man. One giant leak in the syrup tank.',
    needs: [people(100000), fleet('ark', 10), route('mining', 3), route('agriculture', 3)],
    charters: charters(20, 2, { data: 6e23, ship: 3e5 }, { dna: 3e17, biomass: 3e8 }),
    assists: [
      { name: 'Launch a flying saucer', icon: 'food', need: fleet('ark', 25), cost: { food: 5e6, water: 5e6 } },
      { name: 'Open the drive-through', icon: 'biomass', need: route('agriculture', 5), cost: { biomass: 2e8 } },
    ],
  },
  {
    name: 'Triple A Paul-O',
    brief: 'Paul has roadside assistance. The operator needs a cross street. Build a road.',
    report: 'The tow truck has arrived. Paul would like to know if we validate parking.',
    needs: [people(1e6), { page: 'Atlas', label: 'Systems surveyed', target: 12, count: s => s.galaxy.surveyed },
      route('research', 4), route('manufacturing', 4)],
    charters: charters(28, 3, { data: 2e24, ship: 4e5 }, { dna: 8e17, biomass: 4e8 }),
    assists: [
      { name: 'Take the roundabout', icon: 'satellite', need: ring(1), cost: { ship: 2e5 } },
      { name: 'Grow a tow truck', icon: 'dna', need: fleet('living', 25), cost: { dna: 2e17 } },
    ],
  },
  {
    name: 'A Paul-O: The Long Way Home',
    brief: 'One last problem. Every universe has an Earth. Link the colonies into a beacon so Paul can find the one with his stuff on it.',
    report: 'Splashdown! Paul is home. His first words: “Has anyone seen my keys?” A collect call comes in from the Moon.',
    needs: [people(5e6), { page: 'Atlas', label: 'Atlas colonies', target: 16, count: galaxyCount },
      { page: 'Atlas', label: '×2 routes · any share', target: 12, count: matchedRoutes, minColonies: 12 }, ring(1)],
    charters: charters(36, 4, { data: 6e24, ship: 5e5 }, { dna: 2e18, biomass: 5e8 }),
    assists: [
      { name: 'Double the signal', icon: 'probe', need: ring(2), cost: { data: 1e24 } },
      { name: 'Everyone wave', icon: 'worker', need: people(1e7), cost: { food: 2e7, water: 2e7 } },
    ],
  },
  {
    name: 'Lost & Found',
    brief: 'The keys are in the ignition. The ignition is still on the Moon.',
    report: 'The keys fit every A Paul-O ever made. Procurement has some questions.',
    needs: [settledSystems(4), ring(2), fleet('boogaloo', 30)],
    charters: charters(36, 5, { data: 1e25, ship: 5e5 }, { dna: 3e18, biomass: 6e8 }),
    assists: [
      { name: 'Print a spare', icon: 'metal', need: route('manufacturing', 5), cost: { minerals: 2e9 } },
      { name: 'Search the craters', icon: 'probe', need: fleet('lander', 40), cost: { data: 1e24 } },
    ],
  },
  {
    name: 'Return to Sender',
    brief: 'The post office has a backlog of 14 billion years. Open a mail route between star systems.',
    report: 'First delivery: a postcard from Paul saying he got there fine.',
    needs: [interstellar(6), settledSystems(6), people(1e7)],
    charters: charters(48, 6, { data: 2e25, ship: 5e5 }, { dna: 5e18, biomass: 7e8 }),
    assists: [
      { name: 'Sort by universe', icon: 'data', need: interstellar(8), cost: { data: 2e24 } },
      { name: 'Hire more carriers', icon: 'ship', need: fleet('freighter', 50), cost: { ship: 2e5 } },
    ],
  },
  {
    name: 'The Other Pauls',
    brief: 'Four civilizations have sent us the same astronaut. Compare their records before signing for him.',
    report: 'Three are duplicates. The fourth is a very convincing stack of bottles.',
    needs: [branches(4), ring(3), { page: 'Atlas', label: 'Systems surveyed', target: systemLimit, count: s => s.galaxy.surveyed }],
    charters: charters(54, 7, { data: 4e25, ship: 6e5 }, { dna: 8e18, biomass: 8e8 }),
    assists: [
      { name: 'Compare memories', icon: 'book', need: branches(6), cost: { dna: 1e18 } },
      { name: 'Run the DNA tests', icon: 'dna', need: route('research', 8), cost: { biomass: 1e8 } },
    ],
  },
  {
    name: 'A Paul-O 1: The First Launch',
    brief: 'Send one bottle back to the backyard where it all started. The launch window closes in 1969.',
    report: 'The bottle lands next to a slingshot. Someone looks up.',
    needs: [settledSystems(10), interstellar(10), branches(8), fleet('bottle', 100)],
    charters: charters(60, 8, { data: 6e25, ship: 6e5 }, { dna: 1e19, biomass: 1e9 }),
    assists: [
      { name: 'Synchronize the clocks', icon: 'satellite', need: ring(4), cost: { data: 5e24 } },
      { name: 'Aim for the lawn', icon: 'slingshot', need: fleet('sling', 150), cost: { ship: 3e5 } },
    ],
  },
]

export function newFrontier() {
  return { history: [], flight: null }
}

export function frontierOpen(s) {
  return s.phase === 3 && s.civilization.stages.universes === structures.universes.stages.length
}

export function launchFrontier(s, index) {
  const f = s.frontier, trip = expeditions[f.history.length]
  if (!frontierOpen(s) || f.flight || !trip || !Number.isInteger(index)) return false
  const charter = trip.charters[index]
  if (!charter || trip.needs.some(n => n.count(s) < n.target) || !pay(s, charter.cost)) return false
  f.flight = { start: s.time, charter: index, assists: trip.assists.map(() => false) }
  log(s, `${trip.name} · ${charter.name} launched.`, 'good')
  return true
}

export function assistHours(trip) {
  return trip.charters[1].hours / 8
}

function arrival(trip, flight) {
  let hours = trip.charters[flight.charter].hours
  for (const sent of flight.assists) if (sent) hours -= assistHours(trip)
  return flight.start + hours * hour
}

export function frontierRemaining(s) {
  const { history, flight } = s.frontier
  return flight && Math.max(0, arrival(expeditions[history.length], flight) - s.time)
}

export function assistFrontier(s, index) {
  const { history, flight } = s.frontier, trip = expeditions[history.length]
  if (!flight || !Number.isInteger(index) || flight.assists[index] !== false || !frontierRemaining(s)) return false
  const { need, cost, name } = trip.assists[index]
  if (need.count(s) < need.target || !pay(s, cost)) return false
  flight.assists[index] = true
  log(s, `${name} · ${trip.name} took the shortcut.`, 'good')
  return true
}

export function welcomeFrontier(s) {
  if (frontierRemaining(s) !== 0) return false
  const f = s.frontier, trip = expeditions[f.history.length]
  f.history.push(f.flight)
  markUnlock(s, trip.name)
  f.flight = null
  log(s, `${trip.name} · ${trip.report}`, 'gold')
  return true
}

export function frontierPrestige(s) {
  const { history } = s.frontier
  let gain = 0
  for (let i = 0; i < history.length; i++) gain += expeditions[i].charters[history[i].charter].prestige
  return gain
}

export function applyFrontier(s, passive, mult) {
  const { history } = s.frontier
  for (let i = 0; i < history.length; i++) {
    const bonus = expeditions[i].charters[history[i].charter].mult
    for (const key in bonus) mult[key] *= bonus[key]
  }
}

export function frontierGoal(s) {
  const { history, flight } = s.frontier, i = history.length, trip = expeditions[i]
  if (!frontierOpen(s)) return { title: 'Open the Frontier', hint: 'Finish Artificial Universes in Projects.', progress: 0, complete: false }
  if (!trip) return { title: 'Back in the backyard', hint: `All expeditions returned. Claim +${frontierPrestige(s)} extra prestige in Evolution.`, progress: 1, complete: true }
  let part = 0, hint
  if (flight) {
    const left = frontierRemaining(s)
    part = 0.25 + 0.7 * (1 - left / (trip.charters[flight.charter].hours * hour))
    const mins = Math.ceil(left / 60)
    const eta = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`
    hint = left ? `${eta} left. ${flight.assists.includes(false) ? 'Send assists to shorten the flight.' : 'All assists sent.'}` : 'Welcome the expedition home in Frontier.'
  } else {
    for (const need of trip.needs) {
      const count = need.count(s)
      part += 0.25 * Math.min(1, count / need.target) / trip.needs.length
      if (!hint && count < need.target) hint = `${need.page} · ${need.label}: ${count.toLocaleString()} / ${need.target.toLocaleString()}`
    }
    if (!hint) hint = trip.charters.some(c => affordable(s, c.cost)) ? 'Choose a charter and launch in Frontier.' : 'Stock up for an Express or Convoy launch in Frontier.'
  }
  return { title: trip.name, hint, progress: (i + part) / expeditions.length, complete: false }
}

function record(raw, size) {
  requireValue(raw && typeof raw === 'object' && Object.getPrototypeOf(raw) === Object.prototype && Object.keys(raw).length === size)
}

// Planets can be refitted and routes removed while a ship is away. Only check
// facts that cannot be undone, including the minimum number of settled ports.
function possible(s, need) {
  return need.minColonies ? galaxyCount(s) >= need.minColonies : need.count(s) >= need.target
}

export function loadFrontier(raw, s) {
  record(raw, 2)
  const { history, flight } = raw
  requireValue(Array.isArray(history) && history.length <= expeditions.length)
  if (history.length || flight !== null) requireValue(frontierOpen(s))
  const f = newFrontier()
  let earliest = 0
  function readFlight(value) {
    record(value, 3)
    const trip = expeditions[f.history.length], { start, charter, assists } = value
    requireValue(trip && Number.isInteger(charter) && trip.charters[charter])
    requireValue(Number.isFinite(start) && start >= earliest && start <= s.time)
    requireValue(trip.needs.every(n => possible(s, n)))
    requireValue(Array.isArray(assists) && assists.length === trip.assists.length)
    for (let i = 0; i < assists.length; i++) {
      requireValue(typeof assists[i] === 'boolean' && (!assists[i] || possible(s, trip.assists[i].need)))
    }
    return { start, charter, assists: [...assists] }
  }
  for (const value of history) {
    const past = readFlight(value)
    earliest = arrival(expeditions[f.history.length], past)
    requireValue(earliest <= s.time)
    f.history.push(past)
  }
  if (flight !== null) f.flight = readFlight(flight)
  return f
}
