/** @jsx h */
import { h, Fragment } from 'preact'
import { ArrowRight, Check, LockKeyhole } from 'lucide-preact'
import { buildings, resources, rockets, research, projects, evolution } from './catalog.js'
import { hireCost, storageNeeded } from './game.js'
import { constructionProgress, structures, remaining } from './civilization.js'
import { researchCost } from './investments.js'
import { missingRequirement } from './requirements.js'
import { frontierGoal } from './frontier.js'
import { fmt, clock } from './ui.jsx'

const chapters = [
  ['Backyard', 'Build your first rockets and research Even Better Rockets.'],
  ['Industry', 'Build both A Paul-O rockets, three Freighters and the Space Elevator. Research Interplanetary Travel.'],
  ['Exploration', 'Return three expeditions and survey two systems. Ring stage 1 opens Atlas outposts; stage 2 enables Extrasolar Settlement.'],
  ['Colonization', 'Grow 50 colonists, link three Atlas colonies and build the Dyson Swarm. Finish the Ring to unlock evolution and civilization paths.'],
  ['Dyson Sphere', 'Complete the Sphere, Elevator, Orbital Ring and biological evolution.'],
  ['Stellar Engine', 'Commission the starlifting array, magnetic nozzle and fusion drive.'],
  ['Artificial Universes', 'Commission all three stages of Artificial Universes.'],
  ['Frontier', 'Complete eight inter-universe expeditions.'],
]
const finished = (s, id) => s.civilization.stages[id] === structures[id].stages.length
function chapter(s) {
  if (s.phase < 3) return s.phase
  if (!s.tech.swarm) return 3
  if (!finished(s, 'sphere') || !s.tech.beyond || !finished(s, 'elevator') || !finished(s, 'ring')) return 4
  if (!finished(s, 'engine')) return 5
  return finished(s, 'universes') ? 7 : 6
}

function purchase(s, e, page, item, title, hint, cost) {
  const need = storageNeeded(s, e, cost)
  if (need) {
    const name = buildings[need.id].name
    const owned = s.buildings[need.id], target = owned + need.count
    return { page: 'Buildings', item: need.id, title: `Expand storage: ${name}`, hint: `Build ${need.count} more to hold the materials for ${title}.`, progress: owned / target, label: `${owned} / ${target}` }
  }
  let key, progress = 1
  for (const k in cost) {
    const fraction = s.stock[k] / cost[k]
    if (fraction < progress) {
      key = k
      progress = fraction
    }
  }
  const label = key ? `${fmt(s.stock[key])} / ${fmt(cost[key])} ${resources[key][0]}` : 'Ready'
  return { page, item, title, hint: key && hint, progress, label }
}

const advice = {
  algebra: 'Bottle Rockets and Tinkerers earn Experience.',
  geometry: 'Build PVC Rockets for Dolans and Experience.',
  better: 'Telescopes and Dreamers earn Ambition.',
  calculus: 'Rocket Simulator 1999 produces Experience and Ambition.',
  industry: 'Scale up both simulators. Output doubles at 10, 25 and 50 owned.',
  comms: 'Weather Balloons earn Data. Pair Drillers with Refiners for Fuel.',
  travel: 'Boost Data with Signal Compression and Dolans with Subsidies.',
  extraction: 'Buy Asteroid Harvesters with the Exotics from your expeditions.',
  settlement: 'Generation Ships collect DNA. Von Neumann Probes mine Exotics.',
  skin: 'Research colonies and Geneticists produce DNA.',
  growth: 'Staff Biologists with a steady supply of Food and Water.',
  liquid: 'Try Genome Labs and Biosphere Arks for DNA and Biomass.',
  beyond: 'Build Living Starships and research Distributed Consciousness.',
  swarm: 'Living Starships and Autonomous Mining help fund the swarm.',
}
function technology(s, e, id) {
  const goal = missingRequirement(s, id)
  if (goal?.project) return project(s, e, goal.project)
  if (goal) {
    const count = goal.count(s)
    return { page: goal.page, item: goal.item, title: goal.label, hint: goal.hint, label: `${count} / ${goal.target}`, progress: count / goal.target }
  }
  const page = projects[id] ? 'Projects' : evolution[id] ? 'Evolution' : 'Research'
  return purchase(s, e, page, id, research[id].name, advice[id] || 'Build the foundation to unlock its first construction stage.', researchCost(s, id))
}
function project(s, e, id) {
  const n = s.civilization.stages[id], { stages, foundation, name } = structures[id]
  if (foundation && !s.tech[foundation]) return technology(s, e, foundation)
  const stage = stages[n], left = remaining(s, id), item = `stage-${id}`
  if (left === null) return purchase(s, e, 'Projects', item, stage.name, `${name} · Stage ${n + 1} of ${stages.length}`, stage.cost)
  const hint = id === 'ring' && n === 1 ? 'Build outposts in the Atlas while the docks take shape.'
    : id === 'ring' && s.phase === 3 ? 'Match trade routes in the Atlas to finish the Ring faster.'
    : `${name} under construction. Assign a crew or invest in engineering in Projects.`
  return { page: 'Projects', item, title: stage.name, hint: left ? hint : `Commission this stage of the ${name}.`,
    progress: constructionProgress(s, id), label: left ? clock(Math.ceil(left)) : 'Ready' }
}
function objective(s, e, index) {
  if (index === 0) {
    if (!s.rockets.sling && !s.launches) return purchase(s, e, 'Rockets', 'sling', 'Build a Slingshot', 'Stare at the sky to earn your first 10 Ambition.', rockets.sling.cost)
    if (!s.rockets.bottle) return purchase(s, e, 'Rockets', 'bottle', 'Build a Bottle Rocket', 'Collect 3 Scrap and 2 Bottles.', rockets.bottle.cost)
    if (!s.workers) return purchase(s, e, 'Workforce', null, 'Recruit a helper', 'Work for Dolans, then recruit a helper and assign a job.', hireCost)
    if (!Object.values(s.jobs).some(Boolean)) return { title: 'Assign your first helper', hint: 'Use + beside a job. Tinkerers earn Experience for research.', page: 'Workforce', progress: 0, label: '0 / 1' }
    return technology(s, e, ['algebra', 'geometry', 'better', 'calculus', 'industry'].find(id => !s.tech[id]))
  }
  if (index === 1) return technology(s, e, s.tech.comms ? 'travel' : 'comms')
  if (index === 2) {
    const goal = missingRequirement(s, 'settlement')
    return technology(s, e, s.tech.extraction || (goal && !goal.project) ? 'settlement' : 'extraction')
  }
  if (index === 3) {
    if (s.population < 50) return { page: 'Colonies', title: 'Grow your colony', hint: 'Build a Habitat and Water Pump, then grow your population.', progress: s.population / 50, label: `${s.population} / 50` }
    if (!finished(s, 'ring') && !missingRequirement(s, 'swarm')) return project(s, e, 'ring')
    return technology(s, e, 'swarm')
  }
  if (index === 4) {
    if (!s.tech.beyond) return technology(s, e, ['skin', 'growth', 'liquid', 'beyond'].find(id => !s.tech[id]))
    const open = ['sphere', 'elevator', 'ring'].filter(id => !finished(s, id))
    return project(s, e, open.find(id => remaining(s, id) === 0) || open.find(id => remaining(s, id) === null) || open[0])
  }
  if (index < 7) return project(s, e, index === 5 ? 'engine' : 'universes')
  const goal = frontierGoal(s)
  return { ...goal, page: 'Frontier', label: goal.complete ? 'Complete' : `${Math.floor(goal.progress * 100)}%` }
}

export function Roadmap({ s, e, go }) {
  const index = chapter(s), goal = objective(s, e, index)
  return <Fragment>
    <div class="objective">
      <strong>{goal.title}</strong>
      {goal.hint && <p>{goal.hint}</p>}
      <div class="controls"><progress value={goal.progress} max="1" aria-label="Objective progress"/>{goal.label}
        <button class="text" onClick={() => go(goal.page, goal.item)}>{goal.page}<ArrowRight/></button>
      </div>
    </div>
    {chapters.map(([name, hint], i) => <div class={`badge ${i < index ? 'won' : ''}`} key={name}>
      {i < index ? <Check/> : i > index ? <LockKeyhole/> : <ArrowRight class="gold"/>}
      <span><strong class={index === i ? 'gold' : ''}>{name}{i === index && ' · Current'}</strong><br/>{hint}</span>
    </div>)}
  </Fragment>
}
