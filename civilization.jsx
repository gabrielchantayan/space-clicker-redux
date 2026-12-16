/** @jsx h */
import { h, Fragment } from 'preact'
import { useState } from 'preact/hooks'
import { Check, Minus, Plus } from 'lucide-preact'
import { resources, upgrades } from './catalog.js'
import { idle } from './game.js'
import { investmentBonus } from './investments.js'
import { affordable } from './model.js'
import { Art, Product, Quantities, clock, fmt, list, storageHint } from './ui.jsx'
import {
  paths, structures, choosePath, chooseBranch, prerequisite, remaining, startStage, commissionStage,
  civilizationPrestige, buildDuration, toggleQueue, constructionProgress, constructionSpeed, crewSpeed,
  prestigeSpeed, assignCrew, expedite, rushFraction, sendSupplies, supplyFraction, supplyTime,
} from './civilization.js'
import { matchedRoutes } from './requirements.js'

function effects(s, item, scale = 1) {
  const terms = []
  if (item.output) terms.push(`Base +${list(item.output, '/s', scale)}`)
  for (const k in item.mult) terms.push(`×${fmt(item.mult[k])} ${resources[k][0]}`)
  if (item.scaling) {
    const { factor, targets, rule } = item.scaling
    terms.push(`×${fmt(factor(s), 2)} ${targets.map(k => resources[k][0]).join(' & ')} (${rule})`)
  }
  return terms.join(' · ')
}

function PathOption({ s, e, act, id, item, branch, active, owned }) {
  const cost = !owned && item.cost
  const action = owned ? 'Activate' : branch ? 'Develop' : 'Adopt'
  const choose = branch ? chooseBranch : choosePath
  return <Product s={s} e={e} name={item.name} icon={item.icon} cost={cost} detail={effects(s, item)}
    extra={!branch && !active && <div class="detail">{Object.values(item.branches).map(b => b.name).join(' or ')}</div>}>
    {active ? <span class="done"><Check/>Active</span> :
      <button class="action buy" aria-label={`${action} ${item.name}`} title={cost ? list(cost) : 'Switch for free'}
        disabled={cost && !affordable(s, cost)} onClick={() => act(() => choose(s, id))}>{action}</button>}
  </Product>
}

export function Specialization({ s, e, act }) {
  const c = s.civilization, path = paths[c.path], selected = c.paths[c.path]
  return <Fragment>
    <h3 class="section-title">Civilization</h3>
    {Object.entries(paths).map(([id, item]) => <PathOption key={id} s={s} e={e} act={act} id={id} item={item}
      active={c.path === id} owned={c.paths[id]}/>)}
    {path && <Fragment>
      <h3 class="section-title">{path.name} · Branches</h3>
      {Object.entries(path.branches).map(([id, item]) => <PathOption key={id} s={s} e={e} act={act} id={id} item={item}
        branch active={selected.active === id} owned={selected.learned.includes(id)}/>)}
    </Fragment>}
    <h3 class="section-title">Evolution</h3>
  </Fragment>
}

function Crew({ s, act }) {
  const [qty, set] = useState(10)
  const available = idle(s), crew = s.civilization.crew
  return <div class="note">
    <div class="job">
      <span><Art id="worker"/><span class="job-info">Construction crew · +{fmt(100 * crewSpeed(s))}%
        <small>{fmt(available)} unassigned · 25 crew add 25%, up to 50%</small>
      </span></span>
      <button class="step" aria-label="Remove construction crew" disabled={!crew} onClick={() => act(() => assignCrew(s, -qty))}><Minus/></button>
      <b>{fmt(crew)}</b>
      <button class="step" aria-label="Assign construction crew" disabled={!available} onClick={() => act(() => assignCrew(s, qty))}><Plus/></button>
    </div>
    <div class="controls"><Quantities value={qty} set={set}/>
      <b class="good">×{fmt(constructionSpeed(s), 2)} build speed</b>
    </div>
    <div class="detail">{upgrades.engineering.name} {s.tech.engineering ? '+20%' : '(research for +20%)'}
      {' · '}Engineering teams +{fmt(100 * investmentBonus(s, 'engineering'))}% · Prestige +{fmt(100 * prestigeSpeed(s))}%
    </div>
  </div>
}

function Acceleration({ s, e, act, id, item, left }) {
  const { rushed, supplied, arrival } = s.civilization.building[id]
  const travel = supplyTime(s), progress = constructionProgress(s, id)
  return <Fragment>
    <div class="detail">{fmt(100 * progress)}% built · Each boost is available once per stage.</div>
    {rushed ? <div class="detail good">Expedited</div> : !arrival && <div class="controls detail">
      <button class="action" aria-label={`Expedite ${item.name}`} disabled={!affordable(s, item.rush)}
        onClick={() => act(() => expedite(s, id))}>Expedite · {progress + rushFraction >= 1 ? 'Finish now' : `+${rushFraction * 100}%`}</button>
      <span>{list(item.rush)}</span>{storageHint(s, e, item.rush)}
    </div>}
    {s.phase >= 2 && (supplied ? <div class="detail good">Supplies delivered</div> : arrival ?
      <div class="detail gold">Supply expedition · +{supplyFraction * 100}% in {clock(Math.ceil(arrival - s.time))} · Included in ETA</div> :
      left <= travel ? <div class="detail">Too late for a supply expedition</div> :
      <div class="controls detail">
        <button class="action" aria-label={`Send supplies to ${item.name}`} disabled={!affordable(s, item.supply)}
          onClick={() => act(() => sendSupplies(s, id))}>Send supplies · up to +{supplyFraction * 100}% in {clock(travel)}</button>
        <span>{list(item.supply)}</span>{storageHint(s, e, item.supply)}
      </div>)}
  </Fragment>
}

function Structure({ s, e, act, id, item }) {
  const n = s.civilization.stages[id], stage = item.stages[n]
  const lock = prerequisite(s, id), left = remaining(s, id)
  const cost = stage && left === null && stage.cost
  const name = `${item.name} · ${n}/${item.stages.length}`
  const speed = constructionSpeed(s), scale = 1 + investmentBonus(s, 'infrastructure')
  const duration = step => buildDuration(s, step) / speed
  let buildTime = left ?? 0
  for (let i = n + (left === null ? 0 : 1); i < item.stages.length; i++) buildTime += duration(item.stages[i])
  const detail = stage ? `${stage.name} · ${effects(s, stage, scale)}` : item.stages.map(step => effects(s, step, scale)).join(' · ')
  return <Product item={`stage-${id}`} s={s} e={e} name={name} icon={item.icon} cost={cost} detail={detail} extra={<Fragment>
    {lock && <span class="locked">Requires {lock}</span>}
    {id === 'ring' && <div class="detail">
      <span class={n >= 1 && 'good'}>1 · Atlas outposts</span> → <span class={n >= 2 && 'good'}>2 · Extrasolar Settlement & trade routes</span> → <span class={n >= 3 && 'good'}>3 · Evolution & civilization paths</span>
    </div>}
    {id === 'sphere' && <div class={stage ? 'detail' : 'detail good'}>{stage ? 'On completion' : 'Mass production'}: price growth drops to 1% per rocket or building and 0.6% per Workshop level.</div>}
    {stage && <details class="detail">
      <summary>Stage plan · {clock(Math.ceil(buildTime))} build time{item.prestige ? ` · +${item.prestige} prestige` : ''}</summary>
      {item.stages.map((step, i) => <div key={i} class={i < n ? 'good' : 'detail'}>
        {step.name} · {i < n ? 'Active' : clock(Math.ceil(i === n && left !== null ? left : duration(step)))} · {effects(s, step, scale)}
        {i > n && <div>{list(step.cost)}</div>}
      </div>)}
    </details>}
    {stage && !lock && <label class="detail controls">
      <input type="checkbox" checked={!!s.civilization.queue[id]} aria-label={`Queue ${item.name}`}
        onChange={() => act(() => toggleQueue(s, id), false)}/>Auto-build & commission remaining stages
    </label>}
    {s.civilization.queue[id] && cost && <div class="detail">
      {affordable(s, cost, 1, s.automation.reserve) ? 'Starts next minute' : affordable(s, cost) ? 'Waiting on reserved stock' : 'Waiting for materials'}
    </div>}
    {left > 0 && <Acceleration s={s} e={e} act={act} id={id} item={item} left={left}/>}
    {!stage && item.prestige && <div class="good">+{item.prestige} prestige</div>}
  </Fragment>}>
    {!stage ? <span class="done"><Check/>Complete</span> : left === null ?
      <button class="action buy" aria-label={`Build ${stage.name}`} title={list(cost)} disabled={!!lock || !affordable(s, cost)}
        onClick={() => act(() => startStage(s, id))}>Build · {clock(Math.ceil(duration(stage)))}</button> :
      <button class="action buy" aria-label={`Commission ${stage.name}`} disabled={left > 0}
        onClick={() => act(() => commissionStage(s, id))}>{left ? clock(Math.ceil(left)) : 'Commission'}</button>}
  </Product>
}

export function Megastructures({ s, e, act }) {
  if (s.phase < 1) return null
  const gain = civilizationPrestige(s)
  return <Fragment>
    <h3 class="section-title">Megastructures{gain > 0 && ` · +${gain} prestige`}</h3>
    <Crew s={s} act={act}/>
    <p class="note">Queued builds spend available stock, including offline. Automation reserves stay untouched. Uncheck to stop after the current build.</p>
    {s.phase >= 3 && <p class="note">Freight discount: <b class="good">−{Math.min(5, matchedRoutes(s)) * 10}% build time</b> · Each ×2 Atlas route saves 10% on new stages, up to 50%. New routes also speed up Orbital Ring stage 3 in progress.</p>}
    {Object.entries(structures).map(([id, item]) => s.phase >= item.phase &&
      <Structure key={id} s={s} e={e} act={act} id={id} item={item}/>)}
  </Fragment>
}
