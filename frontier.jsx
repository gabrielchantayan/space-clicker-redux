/** @jsx h */
import { h, Fragment } from 'preact'
import { Check } from 'lucide-preact'
import { resources } from './catalog.js'
import { structures } from './civilization.js'
import { affordable } from './model.js'
import { Product, clock, fmt, list } from './ui.jsx'
import { expeditions, assistHours, frontierOpen, frontierRemaining, frontierPrestige, launchFrontier, assistFrontier, welcomeFrontier } from './frontier.js'

function rewards(charter) {
  const terms = Object.entries(charter.mult).map(([key, n]) => `×${n} ${resources[key][0]}`)
  return `${terms.join(' · ')} · +${charter.prestige} prestige`
}

function Checkpoint({ s, need, go }) {
  const n = need.count(s), met = n >= need.target
  return <div class="stat">
    <span>{need.label} · {met ? <small>{need.page}</small> :
      <button class="gold" onClick={() => go(need.page, need.item)}>{need.page} →</button>}</span>
    <span class={met ? 'done' : 'gold'}>{met && <Check/>}{fmt(n)} / {fmt(need.target)}</span>
  </div>
}

function Manifest({ s, trip, preview, go }) {
  return <div class="choice">
    {preview && <h3>Up next · {trip.name}</h3>}
    {trip.needs.map(need => <Checkpoint key={need.label} s={s} need={need} go={go}/>)}
    <p>Match ×2 cargo in Atlas: Mining → Agriculture → Research → Manufacturing → Mining. A closed loop ships at least 50% on each leg back to the same mine.</p>
    {preview && trip.charters.map(c => <p key={c.name}>{c.name} · {list(c.cost)}</p>)}
  </div>
}

function Launch({ s, e, act, trip, go }) {
  const ready = trip.needs.every(n => n.count(s) >= n.target)
  return <Fragment>
    <Manifest s={s} trip={trip} go={go}/>
    <h3 class="section-title">Choose one charter</h3>
    {trip.charters.map((c, i) => <Product key={c.name} s={s} e={e} icon={c.icon} name={`${c.name} · ${clock(c.hours * 3600)}`}
      cost={c.cost} detail={rewards(c)}>
      <button class="action buy" title={list(c.cost)} disabled={!ready || !affordable(s, c.cost)}
        onClick={() => act(() => launchFrontier(s, i))}>Launch {c.name}</button>
    </Product>)}
    <p class="note">Only the listed cargo is spent. Two optional assists can each save {assistHours(trip)}h in flight. Welcome the crew home to earn production bonuses for this run and extra prestige in Evolution.</p>
  </Fragment>
}

function Flight({ s, e, act, trip, go }) {
  const { flight, history } = s.frontier, left = frontierRemaining(s)
  const charter = trip.charters[flight.charter], next = expeditions[history.length + 1]
  return <Fragment>
    <Product icon={charter.icon} name={`${charter.name} · ${left ? `${clock(Math.ceil(left))} left` : 'Arrived'}`} detail={rewards(charter)}>
      <button class="action buy" disabled={left > 0} onClick={() => act(() => welcomeFrontier(s))}>Welcome home</button>
    </Product>
    {left > 0 && <Fragment>
      <h3 class="section-title">Optional assists · save up to {assistHours(trip)}h each</h3>
      {trip.assists.map(({ name, icon, need, cost }, i) => {
        const sent = flight.assists[i]
        return <Product key={name} s={s} e={e} icon={icon} name={name} cost={!sent && cost}
          extra={!sent && <Checkpoint s={s} need={need} go={go}/>}>
          {sent ? <span class="done"><Check/>Sent</span> :
            <button class="action buy" aria-label={`Send assist: ${name}`} title={list(cost)}
              disabled={need.count(s) < need.target || !affordable(s, cost)} onClick={() => act(() => assistFrontier(s, i))}>Send</button>}
        </Product>
      })}
      {next ? <Manifest s={s} trip={next} go={go} preview/> :
        <p class="note">Each loop needs four separate colonies shipping at least 50%: Mining → Agriculture → Research → Manufacturing → the original mine.</p>}
    </Fragment>}
  </Fragment>
}

export function Frontier(props) {
  const { s, go } = props, { history, flight } = s.frontier
  const trip = expeditions[history.length]
  if (!frontierOpen(s)) return <Fragment>
    <div class="choice">
      <h3>Inter-universe expeditions</h3>
      <button class="locked" onClick={() => go('Projects', 'stage-universes')}>Finish Artificial Universes · {s.civilization.stages.universes}/{structures.universes.stages.length} · Projects →</button>
    </div>
    <Manifest s={s} trip={trip} go={go} preview/>
  </Fragment>
  return <Fragment>
    {trip && <Fragment>
      <div class="choice">
        <h3>{history.length + 1}/{expeditions.length} · {trip.name}</h3>
        <p>{trip.brief}</p>
      </div>
      {flight ? <Flight {...props} trip={trip}/> : <Launch {...props} trip={trip}/>}
    </Fragment>}
    {history.length > 0 && <Fragment>
      <h3 class="section-title">{trip ? 'Flight log' : 'Back in the backyard'} · +{frontierPrestige(s)} prestige</h3>
      {!trip && <div class="choice"><button class="action" onClick={() => go('Evolution')}>Prestige in Evolution →</button></div>}
      {history.map(({ charter }, i) => {
        const past = expeditions[i], c = past.charters[charter]
        return <div class="choice" key={past.name}>
          <strong>{past.name} · {c.name}</strong>
          <p>{past.report}</p>
          <div class="good">{rewards(c)}</div>
        </div>
      }).reverse()}
    </Fragment>}
  </Fragment>
}
