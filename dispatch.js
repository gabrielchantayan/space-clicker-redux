import { resources } from './catalog.js'
import { add, counts, credit, log, pay, requireValue } from './model.js'

// Goals count things already accomplished; claiming never consumes them.
export const contracts = {
  fair: {
    phase: 0, sponsor: 'Hillcrest School', name: 'Science fair', icon: 'bottleRocket',
    goals: [['Bottle Rockets', 3, s => s.rockets.bottle]], dolans: 40,
    plan: { name: 'Classroom Wind Tunnel', icon: 'air', cost: { dolans: 25, scrap: 10 }, output: { xp: 1.5, ambition: 0.6 } },
  },
  atlas: {
    phase: 0, sponsor: 'North Coast University', name: 'Star atlas', icon: 'telescope',
    goals: [['Telescopes', 2, s => s.buildings.telescope], ['Library', 1, s => s.buildings.library]],
    dolans: 700, bonus: ['ambition', 20],
  },
  training: {
    phase: 0, sponsor: 'Meridian Aerospace', name: 'Pilot training', icon: 'sim',
    goals: [['Rocket Simulator 1999', 3, s => s.rockets.sim], ['Clubhouse', 1, s => s.buildings.clubhouse]],
    dolans: 4500, bonus: ['xp', 25],
  },
  weather: {
    phase: 1, sponsor: 'National Weather Service', name: 'Storm tracking', icon: 'probe',
    goals: [['Weather Balloons', 5, s => s.rockets.balloon], ['Tracking Station', 1, s => s.buildings.station]],
    dolans: 250000,
    plan: { name: 'Forecast Relay', icon: 'satellite', cost: { dolans: 75000, circuits: 5 }, output: { data: 45, xp: 140 } },
  },
  engines: {
    phase: 1, sponsor: 'Kepler Freight Co.', name: 'Engine trials', icon: 'fuel',
    goals: [['Reusable Boosters', 2, s => s.rockets.reusable], ['Servo Motors level', 1, s => s.workshop.drives]],
    dolans: 5e6, bonus: ['fuel', 20],
  },
  payload: {
    phase: 1, sponsor: 'Government Space Agency', name: 'Orbital supply line', icon: 'ship',
    goals: [['Orbital Freighters', 3, s => s.rockets.freighter], ['Space Elevator', 1, s => s.tech.elevator]],
    dolans: 2e8, bonus: ['data', 25],
  },
  comet: {
    phase: 2, sponsor: 'North Coast University', name: 'Comet survey', icon: 'minerals',
    goals: [['Expeditions returned', 3, s => s.trips], ['Lunar Lander', 1, s => s.rockets.lander]],
    dolans: 1e8,
    plan: { name: 'Comet Catcher', icon: 'probe', cost: { dolans: 2e7, metal: 30000 }, output: { minerals: 3, dna: 0.04 } },
  },
  contact: {
    phase: 2, sponsor: 'Vela Collective', name: 'First contact', icon: 'dna',
    goals: [['Specimen Bank', 1, s => s.buildings.archive], ['Generation Ship', 1, s => s.rockets.generation]],
    dolans: 2e9, bonus: ['minerals', 20],
  },
  seeds: {
    phase: 3, sponsor: 'Vela Collective', name: 'Seed exchange', icon: 'biomass',
    goals: [['Colonists', 25, s => s.population], ['Greenhouses', 2, s => s.buildings.greenhouse]],
    dolans: 5e9,
    plan: { name: 'Symbiotic Reef', icon: 'water', cost: { minerals: 150000, biomass: 4000 }, output: { biomass: 50, dna: 5 } },
  },
  ark: {
    phase: 3, sponsor: 'Andromeda Assembly', name: 'Alien sanctuary', icon: 'colony',
    goals: [['Biosphere Arks', 2, s => s.rockets.ark], ['Living Starship', 1, s => s.rockets.living]],
    dolans: 1e11, bonus: ['dna', 30],
  },
}

// A new focus replaces the previous one. Event rewards never stack permanent upgrades.
export const focusPercent = 25
function option(name, reward, cost, focus) {
  return { name, reward, cost, focus }
}
function event(phase, name, story, a, b) {
  return { phase, name, story, options: [a, b] }
}
export const encounters = {
  shower: event(0, 'Meteor shower', 'A meteorite landed behind the school. A collector wants the intact stone.',
    option('Sell the stone', { dolans: 100 }),
    option('Separate the metals', { copper: 5, scrap: 30 })),
  grant: event(0, 'Government grant', 'Take a small cash grant or supply electronics for a teaching lab.',
    option('Take the grant', { dolans: 180 }),
    option('Equip the lab', { xp: 120 }, { circuits: 2 }, 'xp')),
  discovery: event(0, 'Scientific breakthrough', 'A new fin design survived its first flight. Who gets the plans?',
    option('Send to researchers', { xp: 80 }),
    option('Run a public demo', { ambition: 250 }, { dolans: 60 }, 'ambition')),
  window: event(0, 'Unplanned reentry', 'Your neighbor has returned the rocket. It came with most of his kitchen window.',
    option('Study the impact', { xp: 90 }),
    option('Pay for the window', { ambition: 120 }, { dolans: 50 }, 'scrap')),
  float: event(0, 'The parade is over', 'The local soda company needs someone to dismantle a thirty-foot bottle made of smaller bottles.',
    option('Invoice them', { dolans: 200 }),
    option('Take payment in bottles', { bottles: 100 }, null, 'bottles')),
  cat: event(0, 'Ground control to Mittens', 'A cat has fallen asleep on the launch button. The livestream has 800 viewers.',
    option('Sell ad space', { dolans: 150 }, null, 'dolans'),
    option('Install a second button', { xp: 300 }, { copper: 3 }, 'xp')),
  raffle: event(0, 'First prize', 'The raffle prize is a ride on your rocket. The winner weighs considerably more than a bottle cap.',
    option('Issue a rain check', { ambition: 150 }),
    option('Build a simulator instead', { xp: 400 }, { scrap: 50 }, 'ambition')),
  flare: event(1, 'Solar storm', 'The observatory can collect readings or divert the surge to the refinery.',
    option('Record the flare', { data: 8000 }),
    option('Rewire the array', { fuel: 1200 }, { circuits: 8 }, 'fuel')),
  carrier: event(1, 'Mysterious signal', 'A repeating pulse is drifting out of range. A broadcaster has put in a bid.',
    option('License the recording', { dolans: 2e6 }),
    option('Chase the source', { data: 20000 }, { fuel: 1000 }, 'data')),
  subsidy: event(1, 'Industry grant', 'The ministry will pay for training or match a shipment of raw materials.',
    option('Train engineers', { xp: 1e6 }),
    option('Restock the foundry', { metal: 5000 }, { scrap: 500 })),
  suit: event(1, 'One small step', 'Paul has put both feet in the same leg of his spacesuit. The press is here.',
    option('Sell the footage', { dolans: 3e6 }, null, 'dolans'),
    option('Redesign the suit', { data: 50000 }, { circuits: 5 }, 'data')),
  spoon: event(1, 'The good silverware', 'The foundry has melted the cafeteria cutlery. The night shift would like to eat soup.',
    option('Switch to sandwiches', { xp: 50000 }),
    option('Cast new spoons', { dolans: 5e5 }, { metal: 500 }, 'metal')),
  spill: event(1, 'Black gold', 'There’s oil under the employee parking lot. There’s also an employee parking lot under the oil.',
    option('File an insurance claim', { dolans: 8e5 }),
    option('Install a pump', { data: 100000 }, { metal: 2000 }, 'oil')),
  candle: event(1, 'Birthday launch', 'Paul ordered a cake with 40 candles. Purchasing sent 40 booster engines.',
    option('Measure thrust', { data: 75000 }),
    option('Run a hot-fire test', { xp: 2e6 }, { fuel: 5000 }, 'fuel')),
  debris: event(2, 'Meteor stream', 'An ore-rich debris field is crossing the survey route.',
    option('Map the stream', { data: 1e8 }),
    option('Convert a ship to a net', { minerals: 2500 }, { ship: 1 }, 'minerals')),
  culture: event(2, 'Genetics breakthrough', 'A specimen has begun to divide. Preserve it or grow a larger culture.',
    option('Sequence the sample', { dna: 25 }),
    option('Feed the culture', { dna: 100 }, { minerals: 2000 }, 'dna')),
  beacon: event(2, 'Mysterious transmission', 'A beacon offers a navigation archive in exchange for a relay.',
    option('Study the carrier wave', { data: 2e8 }),
    option('Deploy a relay', { data: 1e9 }, { ship: 3 }, 'data')),
  valet: event(2, 'Lunar parking ticket', 'Paul parked on the bright side. The fine doubles every lunar month.',
    option('Contest jurisdiction', { data: 5e8 }),
    option('Open a tow yard', { dolans: 5e9 }, { metal: 50000 }, 'ship')),
  sneeze: event(2, 'Life on Europa', 'Something in the sample jar just sneezed. The lab would like the lid back.',
    option('Analyze the sneeze', { dna: 80 }),
    option('Fund a quarantine lab', { dna: 500 }, { data: 5e8 }, 'dna')),
  typo: event(2, 'Send more chips', 'The lander needed microprocessors. We sent forty crates of sour cream and onion.',
    option('Sell snacks to the crew', { dolans: 1e9 }),
    option('Launch the correct shipment', { data: 3e9 }, { circuits: 100 }, 'data')),
  lease: event(2, 'Rock for rent', 'An asteroid is listed as a studio apartment. No air, great light, 19-minute commute to itself.',
    option('Photograph the listing', { data: 4e8 }),
    option('Buy the mineral rights', { dna: 300 }, { dolans: 1e9 }, 'minerals')),
  spores: event(3, 'Alien spore exchange', 'A visiting ship offers dormant spores or a living colony.',
    option('Study the spores', { dna: 5000 }),
    option('Seed a greenhouse', { biomass: 5000 }, { water: 8000 }, 'biomass')),
  aurora: event(3, 'Solar superstorm', 'The aurora is changing the microbes in the upper atmosphere.',
    option('Publish the observations', { data: 5e10 }),
    option('Collect the mutations', { dna: 25000 }, { ship: 25 }, 'dna')),
  treaty: event(3, 'Interstellar grant', 'The Assembly will fund commerce or a joint mining venture.',
    option('Accept trade credits', { dolans: 2e10 }),
    option('Supply the venture', { minerals: 1e6 }, { food: 10000 }, 'minerals')),
  potato: event(3, 'Mayor Potato', 'The first crop has won the local election. Its entire platform is irrigation.',
    option('Publish the results', { dna: 10000 }),
    option('Fund the canals', { data: 2e11 }, { metal: 50000 }, 'water')),
  bakery: event(3, 'Rising rapidly', 'The sourdough starter has occupied Deck 6 and is asking for a seat on the council.',
    option('Sequence the yeast', { dna: 40000 }),
    option('Negotiate a bread deal', { dolans: 1e11 }, { water: 50000 }, 'food')),
  clone: event(3, 'Paul on line two', 'Paul is calling to say he’s been cloned without permission. Paul on line one disagrees.',
    option('Interview both Pauls', { data: 1e12 }),
    option('Settle it with a DNA test', { dna: 1e5 }, { biomass: 25000 }, 'dna')),
  moonlight: event(3, 'Lights out', 'The colony next door keeps leaving its artificial sun on. Nobody has slept in six months.',
    option('Sell blackout curtains', { dolans: 4e11 }),
    option('Fit a dimmer switch', { data: 5e12 }, { circuits: 500 }, 'data')),
}
const encountersCount = Object.keys(encounters).length
const pools = []
const focusPhase = {}
for (const id in encounters) {
  const { phase, options } = encounters[id]
  ;(pools[phase] ??= []).push(id)
  for (const { focus } of options) if (focus) focusPhase[focus] ??= phase
}

// Status: 0 open, 1 reward claimed, 2 generator built this run.
export function newDispatch() {
  return { status: counts(contracts), pending: null, nextAt: 75, focus: null, answered: 0, seen: [] }
}
export function carryDispatch(s, next) {
  for (const id in contracts) if (s.dispatch.status[id]) next.dispatch.status[id] = 1
}
export function loadDispatch(raw, s) {
  const d = newDispatch()
  requireValue(raw && typeof raw === 'object' && !Array.isArray(raw))
  for (const key in raw) requireValue(Object.hasOwn(d, key))
  const { status, pending, nextAt, focus, answered = 0, seen = [] } = raw
  requireValue(status && typeof status === 'object' && !Array.isArray(status))
  for (const id in status) {
    requireValue(Object.hasOwn(contracts, id))
    const { phase, plan } = contracts[id]
    const value = status[id]
    requireValue(value === 0 || (value === 1 && (s.prestige > 0 || phase <= s.phase)) || (value === 2 && plan && phase <= s.phase))
    d.status[id] = value
  }
  requireValue(Number.isFinite(nextAt) && nextAt <= Number.MAX_SAFE_INTEGER && nextAt <= s.time + 360)
  if (pending === null) requireValue(nextAt > 0)
  else requireValue(nextAt === 0 && typeof pending === 'string' && Object.hasOwn(encounters, pending) && encounters[pending].phase <= s.phase)
  requireValue(focus === null || (typeof focus === 'string' && Object.hasOwn(focusPhase, focus) && focusPhase[focus] <= s.phase))
  requireValue(Number.isSafeInteger(answered) && answered >= 0)
  requireValue(Array.isArray(seen) && seen.length <= answered && seen.length <= encountersCount && new Set(seen).size === seen.length)
  for (const id of seen) {
    requireValue(typeof id === 'string' && Object.hasOwn(encounters, id) && id !== pending)
    requireValue(encounters[id].phase <= s.phase && encounters[id].phase === encounters[pending ?? seen[0]].phase)
  }
  d.answered = answered
  d.seen = seen
  d.pending = pending
  d.nextAt = nextAt
  d.focus = focus
  return d
}

export function canClaim(s, id) {
  if (s.dispatch.status[id] !== 0) return false
  const item = contracts[id]
  return item.phase <= s.phase && item.goals.every(([, target, count]) => count(s) >= target)
}
export function dispatchReady(s) {
  if (s.dispatch.pending) return true
  for (const id in contracts) if (canClaim(s, id)) return true
  return false
}
export function claimContract(s, id) {
  if (!canClaim(s, id)) return false
  const item = contracts[id]
  s.dispatch.status[id] = 1
  credit(s, 'dolans', item.dolans)
  const reward = item.plan ? `${item.plan.name} blueprint` : `+${item.bonus[1]}% ${resources[item.bonus[0]][0]}`
  log(s, `${item.name}: +${item.dolans} Dolans · ${reward}.`, 'gold')
  return true
}
export function buildGenerator(s, id) {
  if (s.dispatch.status[id] !== 1) return false
  const { phase, plan } = contracts[id]
  if (!plan || s.phase < phase || !pay(s, plan.cost)) return false
  s.dispatch.status[id] = 2
  log(s, `Built ${plan.name}.`, 'good')
  return true
}
export function applyDispatch(s, passive, mult) {
  const { status, focus } = s.dispatch
  if (focus) mult[focus] *= 1 + focusPercent / 100
  for (const id in contracts) {
    if (!status[id]) continue
    const { bonus, plan } = contracts[id]
    if (bonus) mult[bonus[0]] *= 1 + bonus[1] / 100
    if (status[id] === 2) add(passive, plan.output, 1)
  }
}

export function updateDispatch(s) {
  const d = s.dispatch
  if (d.pending || s.time < d.nextAt) return
  const pool = pools[s.phase]
  const last = d.seen.at(-1)
  if (last && (encounters[last].phase !== s.phase || d.seen.length === pool.length)) d.seen = []
  // Draw without replacement, including across reloads. Don't repeat at the deck boundary.
  const available = pool.filter(id => id !== last && !d.seen.includes(id))
  d.pending = available[Math.floor(Math.random() * available.length)]
  d.nextAt = 0
  log(s, `${encounters[d.pending].name} · Choose a response in Missions.`, 'gold')
}
export function blockedReward(s, e, reward) {
  for (const key in reward) if (s.stock[key] + reward[key] > e.cap[key]) return key
}
export function resolveEvent(s, e, id, index) {
  const d = s.dispatch
  if (!id || d.pending !== id || (index !== 0 && index !== 1)) return false
  const { name, options } = encounters[id]
  const choice = options[index]
  if (blockedReward(s, e, choice.reward) || (choice.cost && !pay(s, choice.cost))) return false
  for (const key in choice.reward) credit(s, key, choice.reward[key])
  if (choice.focus) d.focus = choice.focus
  d.answered++
  d.seen.push(id)
  d.pending = null
  // Schedule from the response, not the arrival: no bank of events after offline play.
  d.nextAt = s.time + 180 + Math.floor(Math.random() * 181)
  log(s, `${name}: ${choice.name}.`, 'good')
  return true
}
