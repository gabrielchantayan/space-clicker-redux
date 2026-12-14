/** @jsx h */
import { h, Fragment } from 'preact'
import { Check } from 'lucide-preact'
import { resources } from './catalog.js'
import { affordable } from './model.js'
import { Product, clock, fmt, list } from './ui.jsx'
import { paths, structures, choosePath, chooseBranch, prerequisite, remaining, startStage, commissionStage, civilizationPrestige, buildDuration, toggleQueue } from './civilization.js'
import { matchedRoutes } from './requirements.js'

function effects(s, item) {
  const terms = []
  if (item.output) terms.push(`Base +${list(item.output, '/s')}`)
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
  if (s.phase < 3) return null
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

function Structure({ s, e, act, id, item }) {
  const n = s.civilization.stages[id], stage = item.stages[n]
  const lock = prerequisite(s, id), left = remaining(s, id)
  const cost = stage && left === null && stage.cost
  const name = `${item.name} · ${n}/${item.stages.length}`
  let buildTime = left ?? 0
  for (let i = n + (left === null ? 0 : 1); i < item.stages.length; i++) buildTime += buildDuration(s, item.stages[i])
  const detail = stage ? `${stage.name} · ${effects(s, stage)}` : item.stages.map(step => effects(s, step)).join(' · ')
  return <Product item={`stage-${id}`} s={s} e={e} name={name} icon={item.icon} cost={cost} detail={detail} extra={<Fragment>
    {lock && <span class="locked">Requires {lock}</span>}
    {id === 'sphere' && <div class={stage ? 'detail' : 'detail good'}>{stage ? 'On completion' : 'Mass production'}: price growth drops to 1% per rocket or building and 0.6% per Workshop level.</div>}
    {stage && <details class="detail">
      <summary>Stage plan · {clock(Math.ceil(buildTime))} build time{item.prestige ? ` · +${item.prestige} prestige` : ''}</summary>
      {item.stages.map((step, i) => <div key={i} class={i < n ? 'good' : 'detail'}>
        {step.name} · {i < n ? 'Active' : clock(i === n && left !== null ? s.civilization.building[id].duration : buildDuration(s, step))} · {effects(s, step)}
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
    {!stage && item.prestige && <div class="good">+{item.prestige} prestige</div>}
  </Fragment>}>
    {!stage ? <span class="done"><Check/>Complete</span> : left === null ?
      <button class="action buy" aria-label={`Build ${stage.name}`} title={list(cost)} disabled={!!lock || !affordable(s, cost)}
        onClick={() => act(() => startStage(s, id))}>Build · {clock(buildDuration(s, stage))}</button> :
      <button class="action buy" aria-label={`Commission ${stage.name}`} disabled={left > 0}
        onClick={() => act(() => commissionStage(s, id))}>{left ? clock(Math.ceil(left)) : 'Commission'}</button>}
  </Product>
}

export function Megastructures({ s, e, act }) {
  if (s.phase < 1) return null
  const gain = civilizationPrestige(s)
  return <Fragment>
    <h3 class="section-title">Megastructures{gain > 0 && ` · +${gain} prestige`}</h3>
    <p class="note">Queued builds spend available stock, including offline. Automation reserves stay untouched. Uncheck to stop after the current build.</p>
    {s.phase >= 3 && <p class="note">Freight discount: <b class="good">−{Math.min(5, matchedRoutes(s)) * 10}% build time</b> · Each ×2 Atlas route saves 10% on new stages, up to 50%.</p>}
    {Object.entries(structures).map(([id, item]) => s.phase >= item.phase &&
      <Structure key={id} s={s} e={e} act={act} id={id} item={item}/>)}
  </Fragment>
}
