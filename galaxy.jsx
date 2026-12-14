/** @jsx h */
import { h, Fragment } from 'preact'
import { useMemo, useState } from 'preact/hooks'
import { resources } from './catalog.js'
import { affordable } from './model.js'
import { Product, fmt, list, gains } from './ui.jsx'
import { specialties, shares, systemLimit, refitCost, surveyCost, survey, system, planet, colonize, shipment, setRoute, removeRoute } from './galaxy.js'
import './galaxy.css'

const angles = [196, 315, 88, 146, 10]
const colors = { Iron: '#f08e62', Silicate: '#c9b79f', Ice: '#83d3ff', Carbon: '#b299ed', Basalt: '#f9bd70' }
const lights = { 'Red dwarf': '#ff8054', 'Amber dwarf': '#ffb74f', 'Yellow dwarf': '#ffe695', 'White star': '#9fcaff' }
const factors = {
  mining: 'Ore', agriculture: 'Water & habitability', research: 'Crystals & hostile conditions', manufacturing: 'Ore, crystals & low gravity',
}

function SystemMap({ star, g, selected, select }) {
  const positions = useMemo(() => star.planets.map((p, i) => {
    const r = 15 + 28 * i / (star.planets.length - 1)
    const a = (angles[i] + (p.gravity - 1) * 16) * Math.PI / 180
    return { r, x: 50 + r * Math.cos(a), y: 50 + (r - 2) * Math.sin(a) }
  }), [star])
  return <div class="atlas-map" role="group" aria-label={`${star.name} planetary orbits`}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {positions.map(({ r }, i) => <ellipse key={i} cx="50" cy="50" rx={r} ry={r - 2}
        class={i === selected ? 'charted' : ''} vector-effect="non-scaling-stroke"/>)}
      {star.planets.map((p, i) => {
        const route = g.routes[p.id]
        if (!route) return null
        const target = positions[route.to - star.planets[0].id]
        if (!target) return null
        return <line key={i} x1={positions[i].x} y1={positions[i].y} x2={target.x} y2={target.y} vector-effect="non-scaling-stroke"/>
      })}
    </svg>
    <span class="atlas-sun" style={{ color: lights[star.star] }}/>
    {star.planets.map((p, i) => {
      const role = specialties[g.colonies[p.id]]
      return <button key={p.id} class="atlas-body" aria-label={p.name} aria-pressed={selected === i} onClick={() => select(i)}
        title={`${p.name} · ${p.crust} · ${p.habitability}% habitable${role ? ` · ${role.name}` : ''}`}
        style={{ left: `${positions[i].x}%`, top: `${positions[i].y}%` }}>
        <span class="atlas-globe" style={{ '--rock': colors[p.crust], '--size': `${14 + p.gravity * 6}px` }}/>
        <span class={role ? 'good' : ''} data-above={positions[i].y > 72}>{p.orbit}{role && ' •'}</span>
      </button>
    })}
  </div>
}

function Colony({ s, e, f, act, site }) {
  const g = s.galaxy, current = g.colonies[site.id]
  const [role, choose] = useState(current || 'mining')
  const active = current === role
  const cost = current ? refitCost : site.cost
  const { cargo, product, preferred } = specialties[role]
  let output = site.output[role], imports = 0, processed = 0
  if (active) {
    for (const origin in g.routes) {
      const { to, share } = g.routes[origin]
      if (to !== site.id) continue
      processed += shipment(g, +origin, to, share).made
      imports++
    }
    const exported = g.routes[site.id]?.share || 0
    if (imports || exported) {
      output = { [cargo]: output[cargo] * (1 - exported / 100), [product]: output[product] + processed }
    }
  }
  return <Fragment>
    <div class="choice atlas-site">
      <div class="controls"><h3>{site.name}</h3><span>{site.crust} crust · {site.air} · {site.gravity} g</span>
        <strong class="good">{site.habitability}% habitable</strong></div>
      <div class="atlas-deposits">
        {['ore', 'water', 'crystals'].map(k => <div key={k}>{k} <b>{site[k]}%</b>
          <div><i style={{ width: `${site[k] / 1.55}%` }}/></div></div>)}
      </div>
      <div class="controls">
        <select aria-label="Specialization" value={role} onChange={ev => choose(ev.currentTarget.value)}>
          {Object.entries(specialties).map(([id, item]) => <option key={id} value={id}>{item.name}{id === current ? ' · settled' : ''}</option>)}
        </select>
        <span>Yield: {factors[role]}</span>
      </div>
    </div>
    <Product s={s} e={e} icon={cargo} cost={!active && cost} name={`${site.land * (1 + s.tech.radiation)} land · ${active ? 'Net production' : 'Local production'}`}
      detail={gains(e, f, output)} extra={<Fragment>
        <div class="detail">{resources[preferred][0]} imports → ×2 {resources[product][0]}</div>
        {active && (imports > 0 || g.routes[site.id]) && <div class="detail">{imports} inbound · {g.routes[site.id]?.share || 0}% exported</div>}
        {current && !active && g.routes[site.id] && <span class="locked">New export: {resources[cargo][0]}</span>}
        {s.phase < 3 && <span class="locked">Requires Extrasolar Settlement</span>}
      </Fragment>}>
      {!active && <button class="action buy" title={list(cost)} disabled={s.phase < 3 || !affordable(s, cost)}
        onClick={() => act(() => colonize(s, site.id, role))}>{current ? 'Refit' : 'Settle'}</button>}
    </Product>
  </Fragment>
}

function Flow({ g, from, to, share }) {
  const { sent, cargo, product, made, bonus } = shipment(g, from, to, share)
  return <span>−{fmt(sent, 2)} {resources[cargo][0]}/s → <span class="good">+{fmt(made, 3)} {resources[product][0]}/s{bonus === 2 && ' (×2)'}</span></span>
}

function Destination({ s, act, from, ids }) {
  const g = s.galaxy, old = g.routes[from]
  const [to, target] = useState(old?.to ?? ids.find(id => id !== from))
  const [share, allocate] = useState(old?.share ?? 50)
  const cargo = specialties[g.colonies[from]].cargo
  return <Fragment>
    <span>→</span>
    <select aria-label="Route destination" value={to} onChange={ev => target(+ev.currentTarget.value)}>
      {ids.map(id => {
        if (id === from) return null
        const role = specialties[g.colonies[id]]
        return <option key={id} value={id}>{planet(g, id).name} · {role.name}{role.preferred === cargo && ' ×2'}</option>
      })}
    </select>
    <select aria-label="Export share" value={share} onChange={ev => allocate(+ev.currentTarget.value)}>
      {shares.map(n => <option key={n} value={n}>{n}%</option>)}
    </select>
    <button class="action" disabled={old?.to === to && old.share === share} onClick={() => act(() => setRoute(s, from, to, share))}>
      {old ? 'Update route' : 'Start route'}
    </button>
    <div class="atlas-preview"><Flow g={g} from={from} to={to} share={share}/></div>
  </Fragment>
}

function Shipping({ s, e, act, selected }) {
  const g = s.galaxy, ids = Object.keys(g.colonies).map(Number)
  const [from, origin] = useState(selected ?? ids[0])
  if (ids.length < 2) return <p class="note">Shipping · {ids.length}/2 planets settled</p>
  const old = g.routes[from]
  return <Fragment>
    <div class="choice atlas-shipping">
      <h3>Automatic shipping</h3>
      <div class="controls">
        <select aria-label="Route origin" value={from} onChange={ev => origin(+ev.currentTarget.value)}>
          {ids.map(id => <option key={id} value={id}>{planet(g, id).name} · {specialties[g.colonies[id]].name}</option>)}
        </select>
        <Destination key={`${from}:${old?.to}:${old?.share}`} s={s} act={act} from={from} ids={ids}/>
      </div>
    </div>
    {Object.entries(g.routes).map(([id, lane]) => <Product key={id} s={s} e={e} icon={specialties[g.colonies[id]].cargo}
      name={`${planet(g, +id).name} → ${planet(g, lane.to).name} · ${lane.share}%`}
      detail={<Flow g={g} from={+id} {...lane}/>}>
      <button class="action" disabled={from === +id} onClick={() => origin(+id)}>Edit</button>
      <button class="action" onClick={() => act(() => removeRoute(s, +id))}>Remove</button>
    </Product>)}
  </Fragment>
}

export function Atlas(props) {
  const { s, e, act } = props, g = s.galaxy
  const [index, change] = useState(Math.max(0, g.surveyed - 1))
  const [orbit, select] = useState(0)
  const star = system(g, index), site = star?.planets[orbit]
  const cost = surveyCost(g), complete = g.surveyed === systemLimit
  function show(i) {
    change(i)
    select(0)
  }
  return <Fragment>
    <Product s={s} e={e} icon="telescope" name={`Deep survey · ${g.surveyed}/${systemLimit}`} cost={!complete && cost}
      detail={complete && 'All systems charted'}>
      {!complete && <button class="action buy" title={list(cost)} disabled={!affordable(s, cost)}
        onClick={() => { if (act(() => survey(s))) show(g.surveyed - 1) }}>Survey</button>}
    </Product>
    {star && <Fragment>
      <div class="controls atlas-picker">
        <select aria-label="Star system" value={index} onChange={ev => show(+ev.currentTarget.value)}>
          {Array.from({ length: g.surveyed }, (_, i) => {
            const entry = system(g, i)
            const count = entry.planets.filter(p => g.colonies[p.id]).length
            return <option key={i} value={i}>{entry.name} · {count}/{entry.planets.length} settled</option>
          })}
        </select>
        <span>{star.star}</span>
        <span class="good">• Settled</span>
      </div>
      <SystemMap star={star} g={g} selected={orbit} select={select}/>
      <Colony key={`${site.id}:${g.colonies[site.id]}`} {...props} site={site}/>
      {s.phase >= 3 && <Shipping key={g.colonies[site.id] ? site.id : 'unsettled'} {...props} selected={g.colonies[site.id] ? site.id : null}/>}
    </Fragment>}
  </Fragment>
}
