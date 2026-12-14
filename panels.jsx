/** @jsx h */
import { h, Fragment } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Boxes, Users, ScrollText, ChevronRight, ChevronLeft, Hammer, FlaskConical, BriefcaseBusiness, Orbit, Minus, Plus, LockKeyhole, Check } from 'lucide-preact'
import { Art, Product, Quantities, Yield, clock, fmt, gains, list, storageHint } from './ui.jsx'
import { affordable } from './model.js'
import { Automation } from './automation.jsx'
import { Missions } from './dispatch.jsx'
import { dispatchReady } from './dispatch.js'
import { Atlas } from './galaxy.jsx'
import { Specialization, Megastructures } from './civilization.jsx'
import { remaining } from './civilization.js'
import { resources, markets, buildings, salvage, jobs, careers, upgrades, evolution, projects, missions, offers, worlds, milestones, phases } from './catalog.js'
import { idle, assign, hireCost, maxFlat, recruit, jobInput, crewBonus, crewRate, clickYield, gather, quote, unlocked, buy, learn, promote, multiplier, productionUnits, salvageLimit, recycle, growthCost, settle, depart, trade, worldCost, totalWorlds, prestigeGain } from './game.js'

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
  const [page, setPage] = useState(s.phase)
  const phase = Math.min(s.phase, page)
  const keys = Object.keys(resources).filter(k => resources[k][1] === phase)
  const primary = phase ? keys : keys.slice(0, 4)
  const count = k => <span class="amount" title={`${s.stock[k].toFixed(2)} ${resources[k][0]}`}>{fmt(s.stock[k], 2, true)}{isFinite(e.cap[k]) && <small class={s.stock[k] >= e.cap[k] ? 'gold' : ''}> / {fmt(e.cap[k])}</small>}</span>
  return <section class="panel resources">
    <div class="heading"><h2><Boxes/>Resources</h2>{s.phase > 0 && <div class="pager"><button aria-label="Previous resources" disabled={!phase} onClick={() => setPage(phase - 1)}><ChevronLeft/></button>{phases[phase]}<button aria-label="Next resources" disabled={phase === s.phase} onClick={() => setPage(phase + 1)}><ChevronRight/></button></div>}</div>
    <div class="resource-list">{primary.map(k => {
      const [name, , action] = resources[k]
      return <div key={k} class="resource">
        <strong><Art id={k} size={32}/>{name}</strong>{count(k)}<Yield n={f.rate[k]}/>
        {action ? <button class="action" disabled={s.stock[k] >= e.cap[k]} title={`${k === 'dolans' ? careers[s.career][0] + ' · ' : ''}+${fmt(clickYield(s,e,k),2)} ${name} per click`} onClick={event => {
          const element = event.currentTarget
          const gained = act(() => gather(s, e, k), false)
          if (moving && gained) bubble(element, gained)
        }}>{action}</button> : <span class="passive">×{fmt(e.mult[k],2)} production</span>}
      </div>
    })}</div>
    {!phase && <div class="secondary">{keys.slice(4).map(k => <div key={k} title={k === 'xp' ? 'Earned by Tinkerers, rockets and buildings' : `Rare find from ${k === 'copper' ? 'scrap' : 'bottles'} · Max ${fmt(e.cap[k])}`}><Art id={k} size={23}/><span>{resources[k][0]}</span><b>{fmt(s.stock[k], 2, k === 'xp')}</b>{k === 'xp' && f.rate.xp > 0 && <Yield n={f.rate.xp}/>}</div>)}</div>}
  </section>
}
export function Workers({ s, e, f, act }) {
  const [qty, set] = useState(1)
  const available = idle(s)
  const max = maxFlat(s, hireCost, e.capacity - s.workers)
  const n = qty === Infinity ? Math.max(1, max) : qty
  return <section class="panel workforce">
    <div class="heading"><h2><Users/>Workforce</h2><span class="capacity" title="Helpers hired / capacity"><Art id="worker" size={24}/>{s.workers}<small>/ {fmt(e.capacity)}</small></span></div>
    <div class="work-body">
      <div class="recruit"><button class="action" disabled={max < n} onClick={() => act(() => recruit(s, e, n))}>Recruit helper{n > 1 && ` ×${fmt(n)}`}</button><span><Art id="dolans" size={20}/>{fmt(hireCost.dolans * n)} Dolans</span></div>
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
  </section>
}
export function Activity({ s }) {
  if (!s.events.length) return null
  return <section class="panel activity"><div class="heading"><h2><ScrollText/>Activity</h2></div>
    <div class="events" role="log">{s.events.map((row, i) => <div class={row.type} key={i}><time>{clock(row.time)}</time><span>{row.message}</span></div>)}</div>
  </section>
}

function Salvage({ s, e, act, qty }) {
  return <Fragment>{Object.entries(salvage).map(([key, { component, amount }]) => {
    const limit = salvageLimit(s, e, key)
    const n = qty === Infinity ? Math.max(1, limit) : qty
    const full = s.stock[component] + n > e.cap[component]
    return <Product key={key} s={s} e={e} icon={component} name={resources[component][0]}
      detail={`${fmt(s.stock[component])} / ${fmt(e.cap[component])} · +${fmt(n)} from ${fmt(amount * n)} ${resources[key][0]}`}
      extra={full && <span class="locked">Not enough storage</span>}>
      <button class="action buy" disabled={n > limit} onClick={() => act(() => recycle(s,e,key,n), false)}>Salvage</button>
    </Product>
  })}</Fragment>
}
function Market({ s, e, f, act, group, qty }) {
  return <Fragment>
    {group === 'workshop' && <Salvage s={s} e={e} act={act} qty={qty}/>}
    {Object.entries(markets[group]).map(([id, item]) => {
      if (!unlocked(s, item)) return null
      const owned = s[group][id], { cost, n, ok } = quote(s, e, group, id, qty)
      if (item.boost) {
        const detail = Object.entries(item.boost).map(([k, percent]) =>
          `${resources[k][0]} +${percent * owned}% → +${percent * (owned + n)}%`).join(' · ')
        return <Product key={id} s={s} e={e} icon={item.icon} name={item.name} owned={owned} detail={detail} cost={cost}>
          <button class="action buy" disabled={!ok} title={list(cost)} onClick={() => act(() => buy(s, e, group, id, qty))}>Upgrade{n > 1 && ` ×${fmt(n)}`}</button>
        </Product>
      }
      const units = productionUnits(owned + n) - productionUnits(owned)
      const next = milestones.find(m => m > owned)
      let detail = item.output ? gains(e, f, item.output, units) : ''
      if (item.storage) detail = `Store +${list(item.storage, '', units)}`
      if (item.capacity) detail = `+${fmt(item.capacity * n)} helper capacity`
      if (item.housing) detail = `+${fmt(item.housing * n)} population capacity`
      if (item.land) detail += ` · ${fmt(item.land * n)} land`
      return <Product key={id} s={s} e={e} icon={item.icon} name={item.name} owned={owned} detail={detail} cost={cost}
        extra={item.land && item.land * n > e.land ? <span class="locked">Settle another world for land</span> :
          next <= owned + n && (item.output || item.storage) && <span class="good">×{multiplier(owned + n)} milestone</span>}>
        <button class="action buy" title={`${list(cost)}${next && (item.output || item.storage) ? ` · Double at ${next} owned` : ''}`} disabled={!ok} onClick={() => act(() => buy(s, e, group, id, qty))}>Build{n > 1 && ` ×${fmt(n)}`}</button>
      </Product>
    })}
  </Fragment>
}
function Research({ s, e, act, items, open }) {
  return <Fragment>{Object.entries(items).filter(([,item]) => item.phase <= s.phase).sort(([a, x],[b, y]) => s.tech[a] - s.tech[b] || y.phase - x.phase).map(([id, item]) => {
    const done = s.tech[id], locked = !unlocked(s, item)
    const effect = Object.entries(item.mult || {}).map(([k, v]) => `×${fmt(v)} ${resources[k][0]}`)
    if (item.effect) effect.push(item.effect)
    if (unlocks[id]) effect.push(`Unlock ${unlocks[id].join(', ')}`)
    return <Product key={id} icon={item.icon} name={item.name} s={s} e={e} cost={!done && item.cost} detail={effect.join(' · ')}
      extra={locked && <span class="locked"><LockKeyhole size={12}/>Requires {upgrades[item.requires]?.name || evolution[item.requires]?.name}</span>}>
      {done ? <span class="done"><Check/>Done</span> : <button class="action buy" title={list(item.cost)} disabled={locked || !affordable(s,item.cost)} onClick={() => act(() => learn(s,id))}>{items === projects ? 'Build' : items === evolution ? 'Evolve' : 'Buy'}</button>}
    </Product>
  })}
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
    {Object.entries(missions).map(([id,m]) => <Product key={id} icon="ship" name={m.name} s={s} detail={`−${m.ships} ${m.ships === 1 ? 'ship' : 'ships'} · ${m.crew} crew · ${m.duration/60} min`}
      extra={<Fragment>+{fmt(m.minerals)} exotics · +{m.dna} DNA (20% ×5)
        {m.minerals + s.stock.minerals > e.cap.minerals && <span class="locked">Orbital Hangar needed for full haul</span>}</Fragment>}>
      <button class="action" disabled={!!s.away[id] || idle(s) < m.crew || s.stock.ship < m.ships} onClick={() => act(() => depart(s,id))}>{s.away[id] ? clock(Math.ceil(s.away[id] - s.time)) : 'Launch'}</button>
    </Product>)}
  </Fragment>
}
function Colonies({ s, e, f, act }) {
  const cost = growthCost(s), size = s.tech.growth ? 5 : 1
  const count = totalWorlds(s)
  return <Fragment><p class="note">{count} {count === 1 ? 'colony' : 'colonies'} · {e.land} land free · {fmt(s.population)} / {fmt(e.housing)} population</p>
    <Product icon="worker" name={`Population +${size}`} s={s} e={e} cost={cost}
      extra={s.population + size > e.housing && <span class="locked">Needs Habitat</span>}><button class="action buy" disabled={!affordable(s,cost) || s.population + size > e.housing} onClick={() => act(() => recruit(s,e,1,true))}>Grow</button></Product>
    {Object.entries(worlds).map(([id,w]) => <Product key={id} icon={w.icon} name={w.name} owned={s.worlds[id]} s={s} e={e} detail={`+${w.land * (1 + s.tech.radiation)} land · ${gains(e,f,w.output)}`} cost={worldCost}>
      <button class="action buy" disabled={!affordable(s,worldCost)} onClick={() => act(() => settle(s,id))}>Settle</button>
    </Product>)}
  </Fragment>
}
function Projects(props) {
  return <Fragment><Research {...props} items={projects}/><Megastructures {...props}/></Fragment>
}
function Evolution(props) {
  return <Fragment><Specialization {...props}/><Research {...props} items={evolution}/></Fragment>
}
function projectReady(s) {
  for (const id in s.civilization.building) if (remaining(s, id) === 0) return true
  return false
}
const sections = [
  { name: 'Build', icon: Hammer, tabs: [
    { name: 'Rockets', view: Market, extra: { group: 'rockets' } },
    { name: 'Buildings', view: Market, extra: { group: 'buildings' } },
    { name: 'Workshop', view: Market, extra: { group: 'workshop' } },
  ] },
  { name: 'Research', icon: FlaskConical, tabs: [
    { name: 'Upgrades', view: Research, extra: { items: upgrades } },
    { name: 'Projects', view: Projects, phase: 1, ready: projectReady },
    { name: 'Evolution', view: Evolution, phase: 3 },
  ] },
  { name: 'Manage', icon: BriefcaseBusiness, tabs: [
    { name: 'Jobs', view: Careers },
    { name: 'Trade', view: Trade, ready: s => s.trade >= 0 },
    { name: 'Missions', view: Missions, ready: dispatchReady },
    { name: 'Automation', view: Automation },
  ] },
  { name: 'Space', icon: Orbit, phase: 2, tabs: [
    { name: 'Expeditions', view: Expeditions },
    { name: 'Atlas', view: Atlas },
    { name: 'Colonies', view: Colonies, phase: 3 },
  ] },
]
export function Shop(props) {
  const { s } = props
  const [{ section, tab }, select] = useState({ section: sections[0], tab: sections[0].tabs[0] })
  const [qty, set] = useState(1)
  const { view: View, extra } = tab
  const shop = useRef(null)
  const lastTab = useRef({})
  const offsets = useRef({})
  const pending = useRef(null)

  function changeTab(group, next = lastTab.current[group.name] || group.tabs[0]) {
    if (tab === next) return
    const column = shop.current.parentElement
    // On narrow screens the columns collapse into the document scrollport.
    const desktop = column.clientHeight > 0
    const scroller = desktop ? column : document.scrollingElement
    const panel = shop.current.firstElementChild
    const top = panel.getBoundingClientRect().top - (desktop ? column.getBoundingClientRect().top : 0)
    const pinAt = Math.ceil(scroller.scrollTop + top + panel.clientTop)
    const pinned = scroller.scrollTop >= pinAt
    lastTab.current[group.name] = next
    offsets.current[tab.name] = Math.max(0, scroller.scrollTop - pinAt)
    pending.current = {
      scroller,
      position: pinned ? pinAt + (offsets.current[next.name] || 0) : scroller.scrollTop,
    }
    // Reserve enough space for the tab bar, including the panel's top border.
    const gap = pinned ? top + scroller.scrollTop - pinAt : top
    shop.current.style.setProperty('--bar-y', `${gap}px`)
    select({ section: group, tab: next })
    set(1)
  }

  useLayoutEffect(() => {
    if (!pending.current) return
    const { scroller, position } = pending.current
    scroller.scrollTop = position
    pending.current = null
  }, [tab])

  return <div class="shop" ref={shop}><section class="panel">
    <nav aria-label="Game">
      <div class="sections" role="group" aria-label="Sections">
        {sections.map(group => {
          if (group.phase > s.phase) return null
          const Icon = group.icon
          const ready = group !== section && group.tabs.some(t => (t.phase ?? 0) <= s.phase && t.ready?.(s))
          return <button key={group.name} aria-pressed={section === group} onClick={() => changeTab(group)}>
            <Icon/>{group.name}{ready && <i/>}
          </button>
        })}
      </div>
      <div class="tabs" role="group" aria-label={section.name}>
        {section.tabs.map(t => (t.phase ?? 0) <= s.phase &&
          <button key={t.name} aria-pressed={tab === t} onClick={() => changeTab(section, t)}>
            {t.name}{(t.ready?.(s) || (t.view === Automation && s.automation.enabled)) && <i/>}
          </button>)}
        {View === Market && <Quantities value={qty} set={set} workshop={extra.group === 'workshop'}/>}
      </div>
    </nav>
    <View key={tab.name} {...props} {...extra} qty={qty}/>
  </section></div>
}
