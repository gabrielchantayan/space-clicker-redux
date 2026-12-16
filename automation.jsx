/** @jsx h */
import { h, Fragment } from 'preact'
import { useState } from 'preact/hooks'
import { ArrowUp, X } from 'lucide-preact'
import { jobs, missions, resources, research } from './catalog.js'
import { automate, idle, idleEfficiency, quote, unlocked } from './game.js'
import { affordable } from './model.js'
import { missingRequirement } from './requirements.js'
import { researchCost } from './investments.js'
import { orderCatalog, nextCycle, setOrder } from './automation.js'
import { clock, fmt, storageHint } from './ui.jsx'

const categories = { rockets: 'Rockets', buildings: 'Buildings', workshop: 'Workshop', tech: 'Research', jobs: 'Staffing', reserve: 'Reserves' }
function RuleEditor({ s, act }) {
  const [category, setCategory] = useState('rockets')
  const [choice, setChoice] = useState('')
  const [value, setValue] = useState('10')
  const auto = s.automation
  const catalog = category === 'reserve' ? resources : category === 'jobs' ? jobs : orderCatalog[category]
  const options = Object.entries(catalog).filter(([, item]) => (item.phase ?? item[1]) <= s.phase)
  const key = choice || options[0][0]
  const once = category === 'tech', reserve = category === 'reserve', staff = category === 'jobs'
  const n = once ? 1 : Number(value)
  const valid = once || (value !== '' && (reserve ? n > 0 && n < 1e100 : Number.isSafeInteger(n) && n >= (staff ? 0 : 1) && n <= 1e12))
  const existing = reserve || staff ? Object.hasOwn(auto[category], key) : auto.orders.some(r => r.group === category && r.id === key)
  function submit(event) {
    event.preventDefault()
    if (!valid) return
    act(() => {
      if (staff || reserve) auto[category][key] = n
      else setOrder(auto, category, key, n)
      return true
    }, false)
  }
  return <form class="choice" onSubmit={submit}>
    <div class="controls">
      <select aria-label="Rule type" value={category} onChange={ev => { setCategory(ev.currentTarget.value); setChoice('') }}>
        {Object.entries(categories).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <select aria-label="Rule item" value={key} onChange={ev => setChoice(ev.currentTarget.value)}>
        {options.map(([id, item]) => <option key={id} value={id}>{item.name ?? item[0]}</option>)}
      </select>
      {!once && <label>{reserve ? 'Keep' : staff ? 'Assign' : category === 'workshop' ? 'Level' : 'Own'} <input type="number" aria-label={reserve ? 'Reserve amount' : 'Target count'} min={staff ? 0 : 1} step={reserve ? 'any' : 1} value={value} onInput={ev => setValue(ev.currentTarget.value)}/></label>}
      <button class="action" disabled={!valid || (once && !!s.tech[key])}>{existing ? 'Update rule' : 'Add rule'}</button>
    </div>
  </form>
}
function PriorityRow({ name, detail, remove, promote }) {
  return <div class="choice controls">
    <div class="product-info"><strong>{name}</strong><div class="detail">{detail}</div></div>
    {promote && <button class="step" aria-label={`Move ${name} up`} onClick={promote}><ArrowUp/></button>}
    <button class="step" aria-label={`Remove rule for ${name}`} onClick={remove}><X/></button>
  </div>
}
function orderStatus(s, e, { group, id, target }) {
  const owned = s[group][id], item = orderCatalog[group][id]
  if (owned >= target) return <span class="good">Complete</span>
  if (!unlocked(s, item)) return `Requires ${research[item.requires].name}`
  if (item.land > e.land) return 'Needs land'
  const goal = group === 'tech' && missingRequirement(s, id)
  if (goal) return `${goal.label} ${goal.count(s)}/${goal.target} · ${goal.page}`
  const cost = group === 'tech' ? researchCost(s, id) : quote(s, e, group, id, 1).cost
  const hint = storageHint(s, e, cost)
  const status = affordable(s, cost, 1, s.automation.reserve) ? 'Ready' : affordable(s, cost) ? 'Reserved' : 'Saving'
  return <Fragment>{fmt(owned)} / {fmt(target)} · {status}{hint}</Fragment>
}
export function Automation({ s, e, act, go }) {
  const auto = s.automation
  const [hire, setHire] = useState(String(auto.hire))
  const edit = fn => () => act(() => { fn(); return true }, false)
  const remove = (map, key) => edit(() => { delete map[key] })
  const staff = Object.keys(auto.jobs)
  return <Fragment>
    <div class="choice controls">
      <strong class="product-info">{auto.enabled ? `Next cycle ${clock(Math.ceil(nextCycle(s) - s.time))}` : 'Paused'}</strong>
      <button class="action" onClick={edit(() => { auto.enabled = !auto.enabled })}>{auto.enabled ? 'Pause' : 'Start automation'}</button>
      <button class="action" onClick={() => act(() => automate(s, e))}>Run now</button>
    </div>
    {s.phase >= 1 && <div class="note controls">
      Night shift · {idleEfficiency(s) * 100}% production
      {!s.tech.nightOps ? <button class="text" onClick={() => go('Research', 'nightOps')}>Research Night Operations →</button>
        : s.phase >= 2 && !s.tech.autonomy && <button class="text" onClick={() => go('Research', 'autonomy')}>Research Autonomous Operations →</button>}
    </div>}
    <RuleEditor s={s} act={act}/>
    {auto.orders.length > 0 && <h3 class="section-title">Purchase priority</h3>}
    {auto.orders.map((rule, i) => <PriorityRow key={`${rule.group}:${rule.id}`} name={orderCatalog[rule.group][rule.id].name} detail={orderStatus(s,e,rule)}
      remove={edit(() => auto.orders.splice(i,1))} promote={i > 0 && edit(() => auto.orders.splice(i-1,0,...auto.orders.splice(i,1)))}/>)}
    <h3 class="section-title">Workforce · {idle(s)} unassigned</h3>
    <div class="choice">
      <div class="controls"><label>Recruit up to <input aria-label="Recruit up to" type="number" min="0" value={hire} onInput={ev => setHire(ev.currentTarget.value)}/></label>
        <button class="action" disabled={hire === '' || !Number.isSafeInteger(+hire) || +hire < 0 || +hire > 1e12 || auto.hire === +hire} onClick={edit(() => { auto.hire = +hire })}>Set target</button>
        <small>{auto.hire ? `${fmt(s.workers)} / ${fmt(auto.hire)} helpers` : 'Auto-hiring off'}</small></div>
    </div>
    {staff.map((id, i) => <PriorityRow key={id} name={jobs[id].name} detail={`${fmt(s.jobs[id])} / ${fmt(auto.jobs[id])}`} remove={remove(auto.jobs, id)}
      promote={i > 0 && edit(() => {
        const order = [...staff]
        order.splice(i-1,0,...order.splice(i,1))
        auto.jobs = Object.fromEntries(order.map(k => [k, auto.jobs[k]]))
      })}/>)}
    {s.phase >= 2 && <Fragment><h3 class="section-title">Repeat expeditions</h3>
      {Object.entries(missions).map(([id, mission]) => <div class="choice controls" key={id}>
        <div class="product-info"><strong>{mission.name}</strong><div class="detail">{mission.crew} crew · {mission.ships} {mission.ships === 1 ? 'ship' : 'ships'}{s.away[id] ? ` · ${clock(Math.ceil(s.away[id] - s.time))}` : ''}</div></div>
        <button class="action" aria-label={`Repeat ${mission.name}`} aria-pressed={!!auto.repeat[id]} onClick={auto.repeat[id] ? remove(auto.repeat,id) : edit(() => { auto.repeat[id] = true })}>{auto.repeat[id] ? 'Repeat on' : 'Repeat off'}</button>
      </div>)}
    </Fragment>}
    {Object.keys(auto.reserve).length > 0 && <h3 class="section-title">Reserved stock</h3>}
    {Object.entries(auto.reserve).map(([id, n]) => <PriorityRow key={id} name={resources[id][0]} detail={`Keep ${fmt(n,2)} · ${fmt(s.stock[id],2)} held`} remove={remove(auto.reserve,id)}/>)}
  </Fragment>
}
