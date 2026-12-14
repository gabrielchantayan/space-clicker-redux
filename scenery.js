const branches = {
  biological: 'biological', symbiosis: 'symbiosis', mutation: 'directed',
  machine: 'machine', replication: 'replication', quantum: 'quantum',
  hive: 'hive', brood: 'brood', swarm: 'drones',
  synthetic: 'synthetic', shells: 'shells', memory: 'evolution',
}

function civilization({ civilization: c }) {
  return c.path && branches[c.paths[c.path].active || c.path]
}
function manufacturing({ galaxy }) {
  for (const id in galaxy.colonies) if (galaxy.colonies[id] === 'manufacturing') return 'manufacturing'
}
function elevator(s) {
  return s.tech.elevator && 'elevator'
}
function ring({ tech, civilization: c }) {
  return c.stages.ring ? 'ring' : tech.ring && 'habitat'
}

const universes = [null, 'vacuum', 'seed-universe', 'multiverse']

// Order breaks ties for simultaneous unlocks and saves from before scenery was tracked.
const milestones = [
  [
    () => 'dream',
    s => s.tech.bed && 'night',
    s => s.rockets.bottle && 'backyard',
    s => s.buildings.garage && 'garage',
    s => s.workshop.coils && 'coils',
    s => s.workshop.logger && 'recorder',
    s => s.buildings.telescope && 'telescope',
    s => s.buildings.telescope >= 10 && 'optics',
    s => s.tech.better && 'air',
    s => s.buildings.telescope >= 25 && 'deep-sky',
  ], [
    () => 'spaceport',
    s => s.buildings.observatory && 'observatory',
    s => s.tech.telemetry && 'telemetry',
    s => s.tech.flightTraining && 'training',
    s => s.buildings.station && 'tracking',
    s => s.tech.automation && 'automation',
    s => s.tech.comms && 'command',
    s => (s.rockets.freighter || s.tech.compression) && 'liftoff',
    elevator,
  ], [
    elevator,
    () => 'exploration',
    s => s.away.moon && !s.rockets.lander && 'moon',
    s => s.rockets.lander && 'lander',
    s => s.rockets.lander >= 10 && 'lunar-base',
    s => s.away.europa && 'europa',
    s => s.tech.xenobiology && 'xenobiology',
    s => s.tech.extraction && 'gravity',
    s => s.dispatch.status.contact && 'contact',
    ring,
  ], [
    elevator, ring,
    () => 'colonies',
    s => s.population && 'bloom',
    s => s.worlds.ocean && 'ocean',
    s => s.worlds.ocean >= 2 && 'ocean-city',
    manufacturing,
    s => s.rockets.terra && 'terraform',
    s => s.rockets.ark && 'biosphere',
    s => s.buildings.lab && 'genome',
    s => s.tech.sequencing && 'sequencing',
    s => (s.tech.skin || s.tech.limbs || s.tech.radiation) && 'mutation',
    s => s.tech.beyond && 'evolution',
    civilization,
    s => s.tech.swarm && 'sphere',
    s => s.civilization.stages.engine >= 1 && 'starlift',
    s => s.civilization.stages.engine >= 3 && 'engine',
    s => universes[s.civilization.stages.universes],
  ],
]

// Keep the last newly reached milestone, even when purchased out of order. Only
// the scene name is saved; the active milestones are rebuilt from game state.
export function followScenery(s) {
  const previous = []
  let phase
  function update() {
    const rules = milestones[s.phase]
    if (phase !== s.phase) {
      previous.length = 0
      phase = s.phase
    }
    let latest, fallback, retained = false
    for (let i = 0; i < rules.length; i++) {
      const scene = rules[i](s)
      if (scene) {
        fallback = scene
        if (scene === s.scene) retained = true
        if (previous[i] !== scene) latest = scene
      }
      previous[i] = scene
    }
    s.scene = latest || (retained ? s.scene : fallback)
  }
  const saved = s.scene
  update()
  if (saved && previous.includes(saved)) s.scene = saved
  return update
}
