/** @jsx h */
import { h, Fragment } from 'preact'
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { resources } from './catalog.js'
import { affordable } from './model.js'
import { Product, fmt, list, gains } from './ui.jsx'
import { specialties, shares, systemLimit, refitCost, surveyCost, survey, system, planet, canColonize, colonize, shipment, setRoute, removeRoute } from './galaxy.js'
import './galaxy.css'

const angles = [196, 315, 88, 146, 10]
const colors = { Iron: '#f08e62', Silicate: '#c9b79f', Ice: '#83d3ff', Carbon: '#b299ed', Basalt: '#f9bd70' }
const lights = { 'Red dwarf': '#ff8054', 'Amber dwarf': '#ffb74f', 'Yellow dwarf': '#ffe695', 'White star': '#9fcaff' }
const factors = {
  mining: 'Ore', agriculture: 'Water & habitability', research: 'Crystals & hostile conditions', manufacturing: 'Ore, crystals & low gravity',
}

// Reveal a newly surveyed system or edited route without moving the whole workspace.
function Picker({ label, value, children }) {
  const list = useRef(null)
  useLayoutEffect(() => {
    const box = list.current
    if (box.scrollHeight <= box.clientHeight) return
    const button = box.querySelector('[aria-pressed=true]')
    const top = button.offsetTop, bottom = top + button.offsetHeight
    if (top < box.scrollTop) box.scrollTop = top
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
  }, [value])
  return <div class="atlas-picker" role="group" aria-label={label} ref={list}>{children}</div>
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

function OutpostGuide({ s, go }) {
  const ring = s.civilization.stages.ring
  return <div class="note controls atlas-guide">
    <span>{ring === 0
      ? 'Survey systems now. Commission Mass drivers (Orbital Ring 1) to build specialized planetary outposts.'
      : 'Outposts produce immediately. After Assembly docks (Orbital Ring 2), research Extrasolar Settlement to promote them to colonies at no extra cost and unlock shipping.'}</span>
    {ring < 2
      ? <button class="text" onClick={() => go('Projects', s.tech.ring ? 'stage-ring' : 'ring')}>Orbital Ring →</button>
      : <button class="text" onClick={() => go('Research', 'settlement')}>Extrasolar Settlement →</button>}
  </div>
}

function Colony({ s, e, f, act, site }) {
  const g = s.galaxy, current = g.colonies[site.id]
  const [roles, choose] = useState({})
  const role = roles[site.id] ?? current ?? 'mining'
  const active = current === role, outpost = s.phase === 2
  const cost = current ? refitCost : site.cost
  const { name, cargo, product, preferred } = specialties[role]
  const title = active ? 'Net production' : current ? `Refit to ${name}` : name
  const land = `${site.land * (1 + s.tech.radiation)} land`
  let output = outpost ? site.outpost[role] : site.output[role], imports = 0, processed = 0
  if (active && !outpost) {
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
      <div class="controls"><h3>{site.name}</h3>
        {current ? <strong class="good">{outpost ? 'Outpost' : 'Settled'} · {specialties[current].name}</strong> : 'Unsettled'}
      </div>
      <div class="detail">{site.crust} crust · {site.air} · {site.gravity} g · {site.habitability}% habitable</div>
      <div class="atlas-deposits">
        {['ore', 'water', 'crystals'].map(k => <div key={k}>{k} <b>{site[k]}%</b>
          <div><i style={{ width: `${site[k] / 1.55}%` }}/></div></div>)}
      </div>
      <div class="controls atlas-roles" role="group" aria-label="Specialization">
        {Object.entries(specialties).map(([id, item]) =>
          <button key={id} class="action" aria-pressed={id === role} onClick={() => choose({ ...roles, [site.id]: id })}>{item.name}</button>)}
      </div>
      <div class="detail">Yield: {factors[role]}{!outpost && ` · ${resources[preferred][0]} imports → ×2 ${resources[product][0]}`}</div>
    </div>
    <Product s={s} e={e} icon={outpost ? 'probe' : cargo} cost={!active && cost}
      name={`${title} · ${outpost ? 'Outpost' : land}`}
      detail={gains(e, f, output)} extra={<Fragment>
        {outpost && <div class="detail">As a colony: {land} · {gains(e, f, site.output[role])}</div>}
        {!outpost && current && !active && <div class="detail">Local production before shipping</div>}
        {active && (imports > 0 || g.routes[site.id]) && <div class="detail">{imports} inbound · {g.routes[site.id]?.share || 0}% exported</div>}
        {current && !active && g.routes[site.id] && <span class="locked">New export: {resources[cargo][0]}</span>}
        {!canColonize(s) && <span class="locked">Requires Orbital Ring 1 · Mass drivers</span>}
      </Fragment>}>
      {!active && <button class="action buy" title={list(cost)} disabled={!canColonize(s) || !affordable(s, cost)}
        onClick={() => act(() => colonize(s, site.id, role))}>{current ? 'Refit' : outpost ? 'Build outpost' : 'Settle'}</button>}
    </Product>
  </Fragment>
}

function Flow({ g, from, to, share }) {
  const { sent, cargo, product, made, bonus } = shipment(g, from, to, share)
  return <span>−{fmt(sent, 2)} {resources[cargo][0]}/s → <span class="good">+{fmt(made, 3)} {resources[product][0]}/s{bonus === 2 && ' (×2)'}</span></span>
}

function Ports({ g, ids, value, choose, from }) {
  const destination = from != null
  const cargo = destination && specialties[g.colonies[from]].cargo
  return <div>
    <div class="atlas-label">{destination ? 'To' : 'From'} <b>{planet(g, value).name}</b></div>
    <Picker label={destination ? 'Route destination' : 'Route origin'} value={value}>
      {ids.map(id => {
        if (id === from) return null
        const role = specialties[g.colonies[id]]
        return <button key={id} class="action" aria-pressed={id === value} onClick={() => choose(id)}>
          <b>{planet(g, id).name}</b>
          <span>{role.name}{role.preferred === cargo && <strong class="good"> ×2</strong>}</span>
        </button>
      })}
    </Picker>
  </div>
}

function Shipping({ s, e, act, ids, selected }) {
  const g = s.galaxy
  const editor = useRef(null)
  const [from, origin] = useState(selected ?? ids[0])
  const [drafts, setDrafts] = useState({})
  const old = g.routes[from]
  const route = drafts[from] ?? old
  const to = route?.to ?? ids.find(id => id !== from)
  const share = route?.share ?? 50
  const unchanged = old?.to === to && old.share === share
  function draft(to, share) {
    setDrafts({ ...drafts, [from]: { to, share } })
  }
  function edit(id) {
    origin(id)
    setDrafts({ ...drafts, [id]: g.routes[id] })
    editor.current.scrollIntoView({ block: 'nearest' })
  }
  return <Fragment>
    <div class="choice atlas-shipping" ref={editor}>
      <h3>Automatic shipping</h3>
      <p>One export per colony. ×2 routes match the receiver’s preferred cargo and double its import yield.</p>
      <div class="atlas-ports">
        <Ports g={g} ids={ids} value={from} choose={origin}/>
        <Ports g={g} ids={ids} value={to} choose={id => draft(id, share)} from={from}/>
      </div>
      <div class="controls atlas-share" role="group" aria-label="Export share">
        Export share
        {shares.map(n => <button class="action" key={n} aria-pressed={n === share} onClick={() => draft(to, n)}>{n}%</button>)}
      </div>
      <div class="controls atlas-preview">
        <Flow g={g} from={from} to={to} share={share}/>
        <button class="action" disabled={unchanged} onClick={() => act(() => setRoute(s, from, to, share))}>
          {unchanged ? 'Route active' : old ? 'Update route' : 'Start route'}
        </button>
      </div>
    </div>
    {Object.entries(g.routes).map(([id, lane]) => <Product key={id} s={s} e={e} icon={specialties[g.colonies[id]].cargo}
      name={`${planet(g, +id).name} → ${planet(g, lane.to).name} · ${lane.share}%`}
      detail={<Flow g={g} from={+id} {...lane}/>}>
      <button class="action" onClick={() => edit(+id)}>Edit</button>
      <button class="action" onClick={() => act(() => removeRoute(s, +id))}>Remove</button>
    </Product>)}
  </Fragment>
}

export function Atlas(props) {
  const { s, e, act } = props, g = s.galaxy
  const [index, change] = useState(Math.max(0, g.surveyed - 1))
  const [orbits, setOrbits] = useState({})
  const orbit = orbits[index] ?? 0
  const star = system(g, index), site = star?.planets[orbit]
  const cost = surveyCost(g), complete = g.surveyed === systemLimit
  const ids = s.phase >= 3 && Object.keys(g.colonies).map(Number)
  function select(i) {
    setOrbits({ ...orbits, [index]: i })
  }
  return <div class="atlas">
    <Product s={s} e={e} icon="telescope" name={`Deep survey · ${g.surveyed}/${systemLimit}`} cost={!complete && cost}
      detail={complete ? 'All systems charted' : 'Chart one star system'}>
      {!complete && <button class="action buy" title={list(cost)} disabled={s.phase < 2 || !affordable(s, cost)}
        onClick={() => { if (act(() => survey(s))) change(g.surveyed - 1) }}>Survey</button>}
    </Product>
    {s.phase === 2 && <OutpostGuide s={s} go={props.go}/>}
    {star && <Fragment>
      <div class="choice atlas-systems">
        <h3>{star.name} · {star.star}</h3>
        <Picker label="Star system" value={index}>
          {Array.from({ length: g.surveyed }, (_, i) => {
            const entry = system(g, i)
            let count = 0
            for (const p of entry.planets) if (g.colonies[p.id]) count++
            return <button key={i} class="action" aria-pressed={index === i} onClick={() => change(i)}>
              {entry.name} <span class={count === entry.planets.length ? 'good' : ''}>{count}/{entry.planets.length} {s.phase === 2 ? 'outposts' : 'settled'}</span>
            </button>
          })}
        </Picker>
      </div>
      <div class="atlas-overview">
        <SystemMap star={star} g={g} selected={orbit} select={select}/>
        <div class="atlas-planets" role="group" aria-label="Planets">
          {star.planets.map((p, i) => {
            const role = specialties[g.colonies[p.id]]
            return <button key={p.id} class="action" aria-pressed={orbit === i} onClick={() => select(i)}>
              <b>{p.orbit} · {p.crust} · {p.habitability}%</b>
              <span class={role ? 'good' : ''}>{role?.name ?? 'Unsettled'}</span>
            </button>
          })}
        </div>
      </div>
      <Colony {...props} site={site}/>
      {ids && (ids.length < 2 ? <p class="note">Shipping · {ids.length}/2 planets settled</p> :
        <Shipping {...props} ids={ids} selected={g.colonies[site.id] ? site.id : null}/>)}
    </Fragment>}
  </div>
}
