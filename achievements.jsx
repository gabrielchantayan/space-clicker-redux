/** @jsx h */
import { h, Fragment } from 'preact'
import { useState } from 'preact/hooks'
import {
  Telescope, Rocket, UserPlus, BriefcaseBusiness, Boxes, Handshake, Factory, Orbit, House, Dna,
  Sun, RotateCcw, Moon, Route, Flame, Infinity as InfinityIcon, Monitor, Wrench, Radio,
  Headphones, ClipboardCheck, Store, Construction, Users, ArrowUpFromLine, Satellite, Compass,
  Map, CircleDot, Globe, Building2, GitFork, GraduationCap, Eclipse, PhoneCall, KeyRound, Mail,
  Copy, Hourglass, Check, LockKeyhole,
} from 'lucide-preact'
import { badges, badgeCount, ownership } from './game.js'
import { resources } from './catalog.js'
import { Art, fmt } from './ui.jsx'

const icons = {
  Telescope, Rocket, UserPlus, BriefcaseBusiness, Boxes, Handshake, Factory, Orbit, House, Dna,
  Sun, RotateCcw, Moon, Route, Flame, Infinity: InfinityIcon, Monitor, Wrench, Radio,
  Headphones, ClipboardCheck, Store, Construction, Users, ArrowUpFromLine, Satellite, Compass,
  Map, CircleDot, Globe, Building2, GitFork, GraduationCap, Eclipse, PhoneCall, KeyRound, Mail,
  Copy, Hourglass,
}
const groups = ['Backyard', 'Industry', 'Exploration', 'Colonization', 'Megastructures', 'Frontier', 'Operations'].map(name => ({
  name, ids: Object.keys(badges).filter(id => badges[id].group === name).map(Number),
}))
const collections = Object.entries({ rockets: 'Rockets', buildings: 'Buildings', workshop: 'Workshop', worlds: 'Worlds' }).map(([group, name]) => {
  const tracks = Object.entries(ownership[group])
  return { group, name, tracks, ids: tracks.flatMap(([, track]) => track.ids) }
})

function Goal({ id, s, won }) {
  const { icon, name, hint, count, target, resource, percent } = badges[id]
  const Icon = icons[icon]
  return <div class={won ? 'award earned' : 'award'}>
    <Icon aria-hidden="true"/>
    <div><strong>{name}</strong><div class="detail">{hint}</div>
      <small class={won ? 'good' : ''}>+{percent}% {resources[resource][0]}</small>
    </div>
    {won ? <Check aria-label="Earned"/> : target > 1 ? <small>{fmt(count(s))} / {fmt(target)}</small> : <LockKeyhole aria-label="Locked"/>}
  </div>
}

function Track({ group, id, track, s, earned, visible }) {
  const { item, ids, resource } = track
  if (!ids.some(visible)) return null
  return <div class="award-track">
    <div class="track-name"><Art id={item.icon}/><div><strong>{item.name}</strong>
      <div class="detail">{fmt(s[group][id])} {group === 'workshop' ? 'levels' : 'owned'} · {resources[resource][0]}</div>
    </div></div>
    {ids.map(key => {
      if (!visible(key)) return <span key={key}/>
      const { name, percent, target } = badges[key]
      const won = earned.has(key)
      return <div key={key} class={won ? 'tier earned' : 'tier'} title={name}>
        <strong>{won && <Check aria-label="Earned"/>}{fmt(target)}</strong>
        <small>+{percent}%</small>
      </div>
    })}
  </div>
}

export function Achievements({ s, e }) {
  const [filter, setFilter] = useState('All')
  const [category, setCategory] = useState('all')
  const earned = new Set(s.awards)
  const visible = id => filter === 'All' || earned.has(id) === (filter === 'Earned')
  const sections = []
  function section({ name, ids }, body) {
    const count = ids.reduce((n, id) => n + earned.has(id), 0)
    sections.push(<Fragment key={name}>
      <h3 class="section-title">{name}<small>{count} / {ids.length}</small></h3>
      {body}
    </Fragment>)
  }
  if (category === 'all' || category === 'goals') {
    for (const group of groups) {
      const ids = group.ids.filter(visible)
      if (ids.length) section(group, <div class="awards">{ids.map(id => <Goal key={id} id={id} s={s} won={earned.has(id)}/>)}</div>)
    }
  }
  for (const collection of collections) {
    const { group, ids, tracks } = collection
    if ((category === 'all' || category === group) && ids.some(visible)) {
      section(collection, tracks.map(([id, track]) =>
        <Track key={id} id={id} group={group} track={track} s={s} earned={earned} visible={visible}/>))
    }
  }
  return <Fragment>
    <div class="order award-filters">
      {['All', 'Earned', 'Locked'].map(label => <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}</button>)}
      <select aria-label="Achievement category" value={category} onChange={event => setCategory(event.currentTarget.value)}>
        <option value="all">All categories</option><option value="goals">Milestones</option>
        {collections.map(({ group, name }) => <option key={group} value={group}>{name}</option>)}
      </select>
      <strong>{earned.size} / {badgeCount}</strong>
      <progress aria-label="Achievements earned" max={badgeCount} value={earned.size}/>
    </div>
    <details class="award-bonuses">
      <summary>Permanent production bonuses</summary>
      {earned.size > 0 && <div class="controls">{Object.entries(e.awardBonus).map(([key, value]) =>
        value > 0 && <span class="done" key={key}><Art id={key}/>{resources[key][0]} +{value}%</span>)}</div>}
      <p>Bonuses add up per resource and survive prestige. A completed Dyson Sphere lowers prices for mass production.</p>
    </details>
    {sections.length ? sections : <p class="note">{filter === 'Earned' ? 'No achievements earned in this category yet.' : 'All achievements in this category earned.'}</p>}
  </Fragment>
}
