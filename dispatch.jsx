/** @jsx h */
import { h, Fragment } from 'preact'
import { Check } from 'lucide-preact'
import { phases, resources } from './catalog.js'
import { affordable } from './model.js'
import { Product, clock, fmt, gains, list } from './ui.jsx'
import { contracts, encounters, focusPercent, canClaim, claimContract, buildGenerator, blockedReward, resolveEvent } from './dispatch.js'

const order = Object.keys(contracts).sort((a, b) => contracts[b].phase - contracts[a].phase)
const bonusText = ([key, percent]) => `+${percent}% ${resources[key][0]}`

function Event({ s, e, act }) {
  const { pending, focus, nextAt } = s.dispatch
  const event = encounters[pending]
  const active = focus && <span class="good">Active: +{focusPercent}% {resources[focus][0]}</span>
  if (!event) return <div class="note controls">Next event in {clock(Math.max(0, Math.ceil(nextAt - s.time)))} {active}</div>
  return <Fragment>
    <div class="choice">
      <h3 class="gold">{event.name}</h3>
      <p>{event.story}</p>
      {active && <div class="detail">{active}</div>}
    </div>
    {event.options.map(({ name, reward, cost, focus: next }, i) => {
      const full = blockedReward(s, e, reward)
      return <Product key={name} icon={Object.keys(reward)[0]} s={s} e={e} name={name} cost={cost}
        detail={<Fragment>+{list(reward)}{next && <div class="good">{next === focus ? 'Keep bonus' : focus ? 'Replace bonus' : 'Bonus'}: +{focusPercent}% {resources[next][0]}</div>}</Fragment>}
        extra={full && <span class="locked">Not enough room for {resources[full][0]}</span>}>
        <button class="action buy" aria-label={`Choose ${name}`} disabled={!!full || (cost && !affordable(s, cost))} onClick={() => act(() => resolveEvent(s, e, pending, i))}>Choose</button>
      </Product>
    })}
  </Fragment>
}

function Contract({ id, s, e, act }) {
  const { name, sponsor, icon, goals, dolans, plan, bonus } = contracts[id]
  return <Product s={s} e={e} icon={icon} name={name} detail={sponsor}
    extra={<Fragment>
      <div class="detail controls">{goals.map(([label, target, count]) => {
        const current = count(s)
        return <span key={label} class={current >= target ? 'good' : ''}>{label} {Math.min(current, target)}/{target}</span>
      })}</div>
      <div class="detail gold">+{fmt(dolans)} Dolans · {plan ? `Blueprint: ${plan.name}` : `${bonusText(bonus)} permanently`}</div>
    </Fragment>}>
    <button class="action buy" aria-label={`Claim ${name}`} disabled={!canClaim(s, id)} onClick={() => act(() => claimContract(s, id))}>Claim</button>
  </Product>
}

function Blueprint({ id, s, e, f, act }) {
  const { plan, phase } = contracts[id]
  const built = s.dispatch.status[id] === 2
  const locked = phase > s.phase
  return <Product s={s} e={e} icon={plan.icon} name={plan.name} detail={gains(e, f, plan.output)} cost={!built && !locked && plan.cost}>
    {built ? <span class="done"><Check/>Built</span> : locked ? <span class="locked">Requires {phases[phase]}</span> :
      <button class="action buy" aria-label={`Build ${plan.name}`} title={list(plan.cost)} disabled={!affordable(s, plan.cost)} onClick={() => act(() => buildGenerator(s, id))}>Build</button>}
  </Product>
}

export function Missions(props) {
  const { s } = props
  const open = [], plans = [], bonuses = []
  for (const id of order) {
    const item = contracts[id]
    if (!s.dispatch.status[id]) {
      if (item.phase <= s.phase) open.push(id)
    } else if (item.plan) plans.push(id)
    else bonuses.push(bonusText(item.bonus))
  }
  return <Fragment>
    <Event {...props}/>
    <h3 class="section-title">Contracts</h3>
    {open.length ? open.map(id => <Contract key={id} id={id} {...props}/>) :
      <p class="note">All contracts claimed{phases[s.phase + 1] && ` · Next: ${phases[s.phase + 1]}`}</p>}
    {plans.length > 0 && <Fragment>
      <h3 class="section-title">Blueprints</h3>
      {plans.map(id => <Blueprint key={id} id={id} {...props}/>)}
    </Fragment>}
    {bonuses.length > 0 && <div class="note">Permanent bonuses · <span class="good">{bonuses.join(' · ')}</span></div>}
  </Fragment>
}
