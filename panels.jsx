/** @jsx h */
import { h, Fragment } from 'preact'
import { useState } from 'preact/hooks'
import { Boxes, Users, ScrollText, Rocket, Building2, Hammer, FlaskConical, BriefcaseBusiness, Orbit, Minus, Plus, LockKeyhole, Check, Dna, Globe, Satellite, ArrowLeftRight, ListChecks, Settings2, Sparkles, Factory, ArrowUpToLine, Trophy } from 'lucide-preact'
import { Achievements } from './achievements.jsx'
import { Art, Product, Quantities, Yield, clock, fmt, gains, list, storageHint } from './ui.jsx'
import { affordable } from './model.js'
import { Automation } from './automation.jsx'
import { Missions } from './dispatch.jsx'
import { dispatchReady } from './dispatch.js'
import { Atlas } from './galaxy.jsx'
import { Frontier } from './frontier.jsx'
import { frontierRemaining } from './frontier.js'
import { requirements, missingRequirement } from './requirements.js'
import { Specialization, Megastructures } from './civilization.jsx'
import { Investments } from './investments.jsx'
import { rareChance, researchCost } from './investments.js'
import { remaining } from './civilization.js'
import { resources, markets, buildings, salvage, jobs, careers, upgrades, evolution, projects, missions, offers, worlds, milestones, phases } from './catalog.js'
import { idle, assign, hireCost, maxFlat, recruit, jobInput, crewBonus, crewRate, clickYield, gather, quote, unlocked, buy, learn, promote, multiplier, productionUnits, salvageCost, salvageLimit, recycle, growthCost, settle, depart, trade, worldCost, totalWorlds, prestigeGain, resting, idleEfficiency, flightTime, expeditionMinerals, expeditionDNA, badges, ownership } from './game.js'

const stockList = phases.map((_, phase) => Object.entries(resources).filter(([, r]) => r[1] === phase))
function buildingType(item) {
  if (item.storage) return 'Storage'
  if (item.housing || item.capacity) return 'Workforce & housing'
  const { ship, food, water, biomass, xp, ambition, data, dna } = item.output
  if (ship) return 'Shipyards'
  if (food || water || biomass) return 'Life support'
  if (xp || ambition || data || dna) return 'Science & education'
  return 'Extraction & processing'
}

// Catalog order is the build sequence within each era or building type.
const listings = {}
for (const group in markets) {
  const sections = {}
  for (const [id, item] of Object.entries(markets[group])) {
    const label = group === 'buildings' ? buildingType(item) : phases[item.phase]
    ;(sections[label] ??= []).push([id, item])
  }
  listings[group] = Object.entries(sections)
}
const unlocks = {}
for (const building of Object.values(buildings)) {
  if (building.requires) (unlocks[building.requires] ??= []).push(building.name)
}
function bubble(el, n) {
  const box = el.getBoundingClientRect()
  const text = document.createElement('span')
  text.className = 'float'
  text.textContent = `+${fmt(n, 2)}`
  text.style.left = `${box.left + box.width * (0.3 + Math.random() * 0.4)}px`
  text.style.top = `${box.top}px`
  document.body.append(text)
  text.onanimationend = () => text.remove()
}
export function Resources({ s, e, f, act, moving }) {
  const efficiency = resting(s) ? idleEfficiency(s) : 1
  return <section class="panel resources">
    <div class="heading"><h2><Boxes/>Resources</h2>
      {efficiency < 1 && <small>Night shift · {efficiency * 100}%</small>}
    </div>
    <div class="resource-list">{stockList.map((items, phase) => phase <= s.phase &&
      <div key={phase} role="group" aria-label={phases[phase]}>{items.map(([k, [name, , action]]) => {
      const full = s.stock[k] >= e.cap[k]
      const tip = k === 'xp' ? 'Earned by Tinkerers, rockets and buildings' : k === 'copper' || k === 'circuits' ? `Find in ${k === 'copper' ? 'scrap' : 'bottles'} or salvage in Workshop` : ''
      return <div key={k} class="resource">
        <strong title={tip}><Art id={k}/>{name}</strong>
        <div class="amount" title={`${s.stock[k].toFixed(2)} ${name}`}>
          {fmt(s.stock[k], 2)}{isFinite(e.cap[k]) && <small class={full ? 'gold' : ''}> / {fmt(e.cap[k])}</small>}
        </div>
        <Yield n={f.rate[k] * efficiency}/>
        {action ? <button class="action" disabled={full} title={`${k === 'dolans' ? careers[s.career][0] + ' · ' : ''}+${fmt(clickYield(s,e,k),2)} ${name} per click`} onClick={event => {
          const element = event.currentTarget
          const gained = act(() => gather(s, e, k), false)
          if (moving && gained) bubble(element, gained)
        }}>{action}</button> : <small class="passive" title={`${name} production multiplier`}>×{fmt(e.mult[k],2)}</small>}
      </div>
    })}</div>)}</div>
  </section>
}
function Workers({ s, e, f, act }) {
  const [qty, set] = useState(1)
  const available = idle(s)
  const max = maxFlat(s, hireCost, e.capacity - s.workers)
  const n = qty === Infinity ? Math.max(1, max) : qty
  return <div class="work-body">
      <div class="recruit"><button class="action" disabled={max < n} onClick={() => act(() => recruit(s, e, n))}>Recruit helper{n > 1 && ` ×${fmt(n)}`}</button><span><Art id="dolans" size={20}/>{fmt(hireCost.dolans * n)} Dolans</span><span>Hired {s.workers} / {fmt(e.capacity)}</span></div>
      {e.capacity === s.workers && <div class="locked">Build a Garage for more helpers.</div>}
      <div class="work-label"><span>Unassigned <b class="gold">{available}</b></span><Quantities value={qty} set={set}/></div>
      {Object.entries(jobs).map(([id, job]) => {
        if (!unlocked(s, job)) return null
        const { key } = job
        const input = jobInput(s, id)
        const assigned = s.jobs[id], busy = f.activity[id]
        const full = s.stock[key] >= e.cap[key]
        const missing = f.shortages?.[id]
        const unit = resources[key][0]
        const direct = job.rate * e.mult[key] * e.labor
        const description = `${input ? list(input, '/s') + ' → ' : ''}${fmt(direct, 2)} ${unit}/s per worker`
        const bonus = e.passive[key] && busy ? `+${fmt(100 * crewBonus(busy))}%` : ''
        const output = `+${fmt(crewRate(e, id, assigned ? busy : 1), 2)} ${unit}/s`
        return <div class="job" key={id} title={description + (bonus ? ` · Includes ${bonus} on passive ${unit}` : '')}>
          <span><Art id={key} size={22}/><span class="job-info">{job.name}
            <small class={full || missing ? 'gold' : ''}>
              {full ? `${unit} full` : missing ? `${busy ? output + ' · ' : ''}Needs ${resources[missing][0]}` :
                assigned ? output + (bonus ? ` (${bonus} passive)` : '') : `${output} with 1`}
            </small>
          </span></span>
          <button class="step" aria-label={`Remove ${job.name}`} disabled={!s.jobs[id]} onClick={() => act(() => assign(s, id, -qty))}><Minus/></button>
          <b>{fmt(s.jobs[id])}</b>
          <button class="step" aria-label={`Assign ${job.name}`} disabled={!available} onClick={() => act(() => assign(s, id, qty))}><Plus/></button>
        </div>
      })}
    </div>
}
export function Activity({ s }) {
  if (!s.events.length) return null
  return <section class="panel activity"><div class="heading"><h2><ScrollText/>Activity</h2></div>
    <div class="events" role="log">{s.events.map((row, i) => <div class={row.type} key={i}><time>{clock(row.time)}</time><span>{row.message}</span></div>)}</div>
  </section>
}

function Salvage({ s, e, act, qty }) {
  return <Fragment>{Object.entries(salvage).map(([key, { component }]) => {
    const amount = salvageCost(s, key)
    const limit = salvageLimit(s, e, key)
    const n = qty === Infinity ? limit : qty
    const full = s.stock[component] + Math.max(1, n) > e.cap[component]
    return <Product key={key} s={s} e={e} icon={component} name={resources[component][0]}
      detail={`${fmt(s.stock[component])} / ${fmt(e.cap[component])} · ${fmt(amount * (n || 1))} ${resources[key][0]}${n ? '' : ' per unit'}`}
      extra={full && <span class="locked">Not enough storage</span>}>
      <button class="action buy" disabled={!n || n > limit} onClick={() => act(() => recycle(s,e,key,n), false)}>Salvage ×{n.toLocaleString('en-US')}</button>
    </Product>
  })}</Fragment>
}
function MarketRow({ s, e, f, act, group, qty, id, item }) {
  const owned = s[group][id], { cost, n, ok } = quote(s, e, group, id, qty)
  const next = milestones.find(m => m > owned)
  const units = productionUnits(owned + n) - productionUnits(owned)
  let detail = '', extra
  if (item.boost) {
    detail = Object.entries(item.boost).map(([k, percent]) =>
      `${resources[k][0]} +${percent * owned}% → +${percent * (owned + n)}%`).join(' · ')
  } else if (item.output) detail = gains(e, f, item.output, units)
  else if (item.storage) detail = `Store +${list(item.storage, '', units)}`
  else if (item.capacity) detail = `+${fmt(item.capacity * n)} helper capacity`
  else if (item.housing) detail = `+${fmt(item.housing * n)} population capacity`
  if (item.land) detail += ` · ${fmt(item.land * n)} land`
  const doubles = next && (item.output || item.storage)
  if (item.land * n > e.land) extra = <span class="locked">Settle another world for land</span>
  else if (doubles && next <= owned + n) extra = <span class="good">×{multiplier(owned + n)} milestone</span>
  const track = ownership[group][id]
  let bonus = 0
  for (const key of track.ids) {
    const { target, percent } = badges[key]
    if (target > owned + n) break
    if (target > owned && !s.awards.includes(key)) bonus += percent
  }
  return <Product item={id} s={s} e={e} icon={item.icon} name={item.name} owned={owned} detail={detail} cost={cost}
    extra={<Fragment>{extra}{bonus > 0 && <div class="detail gold">Achievement · +{bonus}% {resources[track.resource][0]} permanently</div>}</Fragment>}>
    <button class="action buy" title={`${list(cost)}${doubles ? ` · Double at ${next} owned` : ''}`} disabled={!ok}
      onClick={() => act(() => buy(s, e, group, id, qty))}>{item.boost ? 'Upgrade' : 'Build'}{n > 1 && ` ×${fmt(n)}`}</button>
  </Product>
}
const newestRockets = [...listings.rockets].reverse()
function Market(props) {
  const { s, group, go } = props
  const [latest, setLatest] = useState(false)
  const sections = latest ? newestRockets : listings[group]
  return <Fragment>
    {group === 'workshop' && <Salvage {...props}/>}
    {group === 'rockets' && s.phase > 0 && <div class="order">Era
      <button aria-pressed={!latest} onClick={() => setLatest(false)}>Earliest first</button>
      <button aria-pressed={latest} onClick={() => setLatest(true)}>Latest first</button>
    </div>}
    {sections.map(([name, entries]) => {
      const visible = entries.filter(([, item]) => unlocked(s, item))
      if (!visible.length) return null
      const next = entries.find(([, item]) => item.phase <= s.phase && item.requires && !s.tech[item.requires])
      return <Fragment key={name}>
        {(group !== 'rockets' || s.phase > 0) && <h3 class="section-title">{name}</h3>}
        {visible.map(([id, item]) => <MarketRow key={id} {...props} id={id} item={item}/>)}
        {next && <div class="note">
          <button class="text" onClick={() => go('Research', next[1].requires)}>
            <LockKeyhole/>{next[1].name} · Research {upgrades[next[1].requires].name} →
          </button>
        </div>}
      </Fragment>
    })}
  </Fragment>
}
const researchByEra = phases.map((name, phase) => ({
  name, phase, ids: Object.keys(upgrades).filter(id => upgrades[id].phase === phase),
})).reverse()
function Research({ s, e, act, items, open, go }) {
  function row(id) {
    const item = items[id]
    const done = s.tech[id], locked = !unlocked(s, item)
    const cost = !done && researchCost(s, id)
    const effect = Object.entries(item.mult || {}).map(([k, v]) => `×${fmt(v,2)} ${resources[k][0]}`)
    if (item.effect) effect.push(item.effect)
    if (unlocks[id]) effect.push(`Unlock ${unlocks[id].join(', ')}`)
    return <Product key={id} item={id} icon={item.icon} name={item.name} s={s} e={e} cost={cost} detail={effect.join(' · ')}
      extra={!done && <Fragment>
        {locked && <button class="locked" onClick={() => go(items === evolution ? 'Evolution' : 'Research', item.requires)}>
          <LockKeyhole size={12}/>Requires {items[item.requires].name} →
        </button>}
        {requirements[id]?.map(goal => <button class={goal.count(s) >= goal.target ? 'done' : 'locked'} key={goal.label} onClick={() => go(goal.page, goal.project && s.tech[goal.project] ? `stage-${goal.project}` : goal.project || goal.item)}>
          {goal.label} {Math.min(goal.count(s), goal.target)}/{goal.target} · {goal.page} →
        </button>)}
      </Fragment>}>
      {done ? <span class="done"><Check/>Done</span> : <button class="action buy" title={list(cost)} disabled={locked || !!missingRequirement(s, id) || !affordable(s,cost)} onClick={() => act(() => learn(s,id))}>{items === projects ? 'Build' : items === evolution ? 'Evolve' : 'Buy'}</button>}
    </Product>
  }
  if (items === upgrades) {
    const complete = []
    const groups = researchByEra.map(({ name, phase, ids }) => {
      if (phase > s.phase) return null
      const pending = []
      for (const id of ids) (s.tech[id] ? complete : pending).push(id)
      if (!pending.length) return null
      return <Fragment key={name}>
        <h3 class="section-title">{name} <small>{ids.length - pending.length} / {ids.length}</small></h3>
        {pending.map(row)}
      </Fragment>
    })
    return <Fragment>{groups}
      {complete.length > 0 && <details class="completed"><summary class="section-title">Completed · {complete.length}</summary>{complete.map(row)}</details>}
    </Fragment>
  }
  return <Fragment>
    {Object.keys(items).filter(id => items[id].phase <= s.phase).map(row)}
    {items === evolution && <div class="note"><button class="action" onClick={() => open('Prestige')}>Prestige · +{prestigeGain(s)}</button></div>}
  </Fragment>
}
function Careers({ s, e, act }) {
  return <Fragment>{careers.map(([name, wage, cost], i) => <Product key={name} icon="worker" name={name} s={s} e={e} detail={`${fmt(wage)} base Dolans per Work click`} cost={i > s.career && cost}>
    {i <= s.career ? <span class="done"><Check/>{i === s.career ? 'Current' : 'Past'}</span> : <button class="action buy" title={`Requires ${careers[i-1][0]} · ${list(cost)}`} disabled={s.career + 1 !== i || !affordable(s,cost)} onClick={() => act(() => promote(s))}>Apply</button>}
  </Product>)}</Fragment>
}
function Trade({ s, e, act }) {
  const offer = offers[s.trade]
  if (!offer) return <p class="note">Next trader: {clock(Math.ceil(s.traderAt - s.time))}</p>
  const full = Object.entries(offer.reward).some(([k,v]) => s.stock[k] + v > e.cap[k])
  return <Product icon={Object.keys(offer.reward)[0]} name={list(offer.reward)} s={s} e={e} detail={`Leaves in ${clock(Math.ceil(s.traderEnds - s.time))}${full ? ' · Not enough space' : ''}`} cost={offer.cost}
    extra={full && storageHint(s, e, offer.reward)}>
    <button class="action buy" disabled={full || !affordable(s, offer.cost)} onClick={() => act(() => trade(s,e))}>Trade</button>
  </Product>
}
function Expeditions({ s, e, act }) {
  return <Fragment>
    {Object.entries(missions).map(([id,m]) => <Product key={id} icon="ship" name={m.name} s={s} detail={`−${m.ships} ${m.ships === 1 ? 'ship' : 'ships'} · ${m.crew} crew · ${clock(flightTime(s,m))}`}
      extra={<Fragment>+{fmt(expeditionMinerals(s,m))} exotics · +{expeditionDNA(s,m)} DNA ({fmt(rareChance(s) * 100, 2)}% ×5)
        {expeditionMinerals(s,m) + s.stock.minerals > e.cap.minerals && <span class="locked">Orbital Hangar needed for full haul</span>}</Fragment>}>
      <button class="action" disabled={!!s.away[id] || idle(s) < m.crew || s.stock.ship < m.ships} onClick={() => act(() => depart(s,id))}>{s.away[id] ? clock(Math.ceil(s.away[id] - s.time)) : 'Launch'}</button>
    </Product>)}
  </Fragment>
}
function Colonies({ s, e, f, act, go }) {
  const cost = growthCost(s), size = s.tech.growth ? 5 : 1
  const count = totalWorlds(s)
  const max = maxFlat(s, cost, Math.floor((e.housing - s.population) / size))
  return <Fragment><div class="note controls">{count} {count === 1 ? 'colony' : 'colonies'} · {e.land} land free · {fmt(s.population)} / {fmt(e.housing)} population
    <button class="text" onClick={() => go('Atlas')}>Specialize planets & ship goods →</button></div>
    <Product icon="worker" name={`Population +${size}`} s={s} e={e} cost={cost}
      extra={s.population + size > e.housing && <button class="locked" onClick={() => go('Buildings','habitat')}>Build a Habitat →</button>}>
      <button class="action" disabled={!max} onClick={() => act(() => recruit(s,e,1,true))}>Grow</button>
      <button class="action" disabled={!max} onClick={() => act(() => recruit(s,e,max,true))}>Max (+{fmt(max * size)})</button>
    </Product>
    {Object.entries(worlds).map(([id,w]) => <Product key={id} icon={w.icon} name={w.name} owned={s.worlds[id]} s={s} e={e} detail={`+${w.land * (1 + s.tech.radiation)} land · ${gains(e,f,w.output)}`} cost={worldCost}>
      <button class="action buy" disabled={!affordable(s,worldCost)} onClick={() => act(() => settle(s,id))}>Settle</button>
    </Product>)}
  </Fragment>
}
function Projects(props) {
  const { s, go } = props
  return <Fragment>
    {s.phase === 2 && s.civilization.stages.ring > 0 && <div class="note controls">
      <button class="text" onClick={() => go('Atlas')}>Build planetary outposts →</button>
      {s.civilization.stages.ring >= 2 && <button class="text" onClick={() => go('Research', 'settlement')}>Research Extrasolar Settlement →</button>}
    </div>}
    <Research {...props} items={projects}/>
    <Megastructures {...props}/>
    <Investments {...props}/>
  </Fragment>
}
function Evolution(props) {
  if (props.s.civilization.stages.ring < 3) return <div class="note">
    <button class="text" onClick={() => props.go('Projects', 'stage-ring')}>Finish the Orbital Ring to unlock evolution and civilization paths →</button>
    <p>Connect matching Atlas colonies to speed up construction.</p>
    <button class="action" onClick={() => props.open('Prestige')}>Prestige · +{prestigeGain(props.s)}</button>
  </div>
  return <Fragment><Specialization {...props}/><Research {...props} items={evolution}/></Fragment>
}
function projectReady(s) {
  for (const id in s.civilization.building) if (remaining(s, id) === 0) return true
  return false
}
const pages = [
  { group: 'Program', name: 'Rockets', icon: Rocket, view: Market, extra: { group: 'rockets' } },
  { name: 'Buildings', icon: Building2, view: Market, extra: { group: 'buildings' } },
  { name: 'Research', icon: FlaskConical, view: Research, extra: { items: upgrades } },
  { name: 'Workshop', icon: Hammer, view: Market, extra: { group: 'workshop' } },
  { name: 'Projects', icon: Factory, view: Projects, phase: 1, ready: projectReady },
  { name: 'Evolution', icon: Dna, view: Evolution, phase: 3 },
  { group: 'Operations', name: 'Workforce', icon: Users, view: Workers, ready: s => idle(s) > 0 },
  { name: 'Career', icon: BriefcaseBusiness, view: Careers },
  { name: 'Missions', icon: ListChecks, view: Missions, ready: dispatchReady },
  { name: 'Achievements', icon: Trophy, view: Achievements },
  { name: 'Trade', icon: ArrowLeftRight, view: Trade, ready: s => s.trade >= 0 },
  { name: 'Automation', icon: Settings2, view: Automation, ready: s => s.automation.enabled },
  { group: 'Space', name: 'Expeditions', icon: Satellite, view: Expeditions, phase: 2 },
  { name: 'Atlas', icon: Orbit, view: Atlas, phase: 2 },
  { name: 'Colonies', icon: Globe, view: Colonies, phase: 3 },
  { name: 'Frontier', icon: Sparkles, view: Frontier, phase: 3, ready: s => frontierRemaining(s) === 0 },
]
export function Navigation({ s, page, go }) {
  return <nav class={s.phase >= 2 ? 'space' : ''} aria-label="Game">{pages.map(({ name, group, icon: Icon, phase = 0, ready }) => phase <= s.phase &&
    <Fragment key={name}>
      {group && <h3>{group}</h3>}
      <button class={group && 'group-start'} aria-pressed={page === name} onClick={() => go(name)}>
        <Icon/>{name}{name === 'Missions' && s.dispatch.pending ? <small class="event-flag">Event</small> : ready?.(s) && <i/>}
      </button>
    </Fragment>
  )}</nav>
}
export function Shop(props) {
  const { page } = props
  const [qty, set] = useState(1)
  const { view: View, extra, icon: Icon } = pages.find(p => p.name === page)
  return <section class="panel shop">
    <div class="heading"><h2><Icon/>{page}</h2>
      {View === Market && <Quantities value={qty} set={set} workshop={extra.group === 'workshop'}/>}
      <button class="return-nav" aria-label="Back to navigation" onClick={() => document.querySelector('nav').scrollIntoView()}><ArrowUpToLine/></button>
    </div>
    <View {...props} {...extra} qty={qty}/>
  </section>
}
